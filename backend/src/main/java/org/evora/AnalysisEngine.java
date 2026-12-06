package org.evora;

import java.util.*;
import static org.evora.Model.*;

/** Pure, bounded, deterministic analysis. No network calls or shared mutable state. */
public final class AnalysisEngine {
    public static final List<String> FACTORS = List.of("demand", "accessibility", "chargingGap", "renewable");
    public static final String VERSION = "spacing-suitability-exact-v1";
    private static final Map<String, List<Double>> PROFILES = Map.of(
        "balanced", List.of(.35,.25,.25,.15), "demand", List.of(.5,.2,.2,.1),
        "renewable", List.of(.25,.2,.2,.35), "coverage", List.of(.25,.2,.4,.15));

    public Map<String, Double> weights(String profile, Map<String, Double> custom) {
        if ("custom".equals(profile)) {
            if (custom == null || !custom.keySet().equals(new HashSet<>(FACTORS)))
                throw new IllegalArgumentException("Custom weights require exactly demand, accessibility, chargingGap and renewable");
            double total = 0;
            for (String key : FACTORS) {
                Double value = custom.get(key);
                if (value == null || !Double.isFinite(value) || value < 0 || value > 100)
                    throw new IllegalArgumentException("Weights must be finite and between 0 and 100");
                total += value;
            }
            if (total <= 0) throw new IllegalArgumentException("At least one weight must be positive");
            Map<String,Double> normalized = new LinkedHashMap<>();
            for (String key : FACTORS) normalized.put(key, custom.get(key)/total);
            return Collections.unmodifiableMap(normalized);
        }
        if (!PROFILES.containsKey(profile)) throw new IllegalArgumentException("Unknown profile");
        if (custom != null) throw new IllegalArgumentException("Use profile custom when supplying customWeights");
        Map<String,Double> result = new LinkedHashMap<>();
        for (int i=0;i<FACTORS.size();i++) result.put(FACTORS.get(i),PROFILES.get(profile).get(i));
        return Collections.unmodifiableMap(result);
    }
    public List<ScoredSite> rank(List<Site> sites, Map<String,Double> weights) {
        List<ScoredSite> scored = new ArrayList<>();
        for (Site site : sites) {
            Map<String,Double> parts = new LinkedHashMap<>();
            for (String factor : FACTORS) parts.put(factor, site.factor(factor)*weights.get(factor));
            double score = parts.values().stream().mapToDouble(Double::doubleValue).sum();
            scored.add(new ScoredSite(site,score,Collections.unmodifiableMap(parts),0));
        }
        scored.sort(Comparator.comparingDouble(ScoredSite::overallScore).reversed().thenComparing(s->s.site().id()));
        List<ScoredSite> result = new ArrayList<>();
        for (int i=0;i<scored.size();i++) {
            ScoredSite s=scored.get(i); result.add(new ScoredSite(s.site(),s.overallScore(),s.contributions(),i+1));
        }
        return List.copyOf(result);
    }
    public static double distance(Site a, Site b) {
        double lat=Math.toRadians(b.latitude()-a.latitude()), lon=Math.toRadians(b.longitude()-a.longitude());
        double h=Math.pow(Math.sin(lat/2),2)+Math.cos(Math.toRadians(a.latitude()))*
            Math.cos(Math.toRadians(b.latitude()))*Math.pow(Math.sin(lon/2),2);
        return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
    }
    public Solution greedy(List<ScoredSite> ranked, int count, double spacing) {
        List<ScoredSite> chosen=new ArrayList<>();
        for (ScoredSite candidate:ranked) {
            if (chosen.size()>=count) break;
            if (chosen.stream().allMatch(s->distance(s.site(),candidate.site())>=spacing)) chosen.add(candidate);
        }
        return solution(chosen);
    }
    public Solution exact(List<ScoredSite> ranked, int count, double spacing) {
        if (ranked.size()>20 || count<1 || count>20 || !Double.isFinite(spacing) || spacing<0 || spacing>100)
            throw new IllegalArgumentException("Exact solver supports 1–20 requested sites, at most 20 candidates and spacing in [0,100] km");
        // Sort by ID so ties and summation order cannot depend on input order.
        List<ScoredSite> sites=ranked.stream().sorted(Comparator.comparing(s->s.site().id())).toList();
        long[] conflicts=new long[sites.size()];
        for(int i=0;i<sites.size();i++) for(int j=0;j<i;j++)
            if(distance(sites.get(i).site(),sites.get(j).site())<spacing) {
                conflicts[i]|=1L<<j; conflicts[j]|=1L<<i;
            }
        Search search=new Search(sites,conflicts,count);
        search.visit(0,0,0,0);
        List<ScoredSite> chosen=new ArrayList<>();
        for(int i=0;i<sites.size();i++) if((search.bestMask&(1L<<i))!=0) chosen.add(sites.get(i));
        return solution(chosen);
    }
    private static final class Search {
        final List<ScoredSite> sites; final long[] conflicts; final int limit;
        int bestCount=-1; double bestScore=-1; long bestMask;
        Search(List<ScoredSite> sites,long[] conflicts,int limit) {this.sites=sites;this.conflicts=conflicts;this.limit=limit;}
        void visit(int index,long mask,int count,double score) {
            if(count>bestCount || count==bestCount && (score>bestScore || score==bestScore && earlier(mask,bestMask))) {
                bestCount=count;bestScore=score;bestMask=mask;
            }
            if(count==limit || index==sites.size() || count+sites.size()-index<bestCount) return;
            if((mask&conflicts[index])==0) visit(index+1,mask|(1L<<index),count+1,score+sites.get(index).overallScore());
            visit(index+1,mask,count,score);
        }
        boolean earlier(long left,long right) {
            for(int i=0;i<sites.size();i++) if(((left>>>i)&1)!=((right>>>i)&1)) return ((left>>>i)&1)==1;
            return false;
        }
    }
    private Solution solution(List<ScoredSite> chosen) {
        List<ScoredSite> sorted=chosen.stream().sorted(Comparator.comparing(s->s.site().id())).toList();
        double score=sorted.stream().mapToDouble(ScoredSite::overallScore).sum();
        Double separation=null;
        for(int i=0;i<sorted.size();i++) for(int j=0;j<i;j++) {
            double d=distance(sorted.get(i).site(),sorted.get(j).site());
            separation=separation==null?d:Math.min(separation,d);
        }
        return new Solution(sorted.stream().map(s->s.site().id()).toList(),
            new Objective(sorted.size(),score,sorted.isEmpty()?0:score/sorted.size(),separation));
    }
    public Report analyze(DatasetInfo dataset, Scenario request) {
        if(!dataset.id().equals(request.datasetId())) throw new IllegalArgumentException("Unknown datasetId");
        Map<String,Double> w=weights(request.profile(),request.customWeights());
        List<ScoredSite> ranked=rank(dataset.sites(),w);
        Solution exact=exact(ranked,request.stationCount(),request.minimumSpacingKm());
        Solution greedy=greedy(ranked,request.stationCount(),request.minimumSpacingKm());
        List<String> warnings=new ArrayList<>(dataset.notes());
        warnings.add("Distances are spherical great-circle approximations, not road travel distances.");
        warnings.add("Spacing applies only between selected new sites; land, grid, costs and charger capacity are not modeled.");
        warnings.add("Exact means optimal for the stated count-first suitability objective on this dataset, not a validated real-world optimum.");
        if(exact.objective().count()<request.stationCount()) warnings.add("Requested station count is infeasible under the supplied spacing constraint.");
        Sensitivity sensitivity=request.sensitivity()?sensitivity(dataset.sites(),w,request,exact):null;
        return new Report(VERSION,dataset,request,w,ranked,exact,greedy,
            exact.objective().count()==greedy.objective().count()?exact.objective().totalSuitability()-greedy.objective().totalSuitability():null,
            exact.objective().count()==request.stationCount()?"TARGET_REACHED":"CAPACITY_SHORTFALL",List.copyOf(warnings),sensitivity);
    }
    private Sensitivity sensitivity(List<Site> sites,Map<String,Double> base,Scenario request,Solution baseline) {
        List<Variation> variants=new ArrayList<>(); Map<String,Integer> counts=new TreeMap<>();
        sites.forEach(s->counts.put(s.id(),0));
        for(String factor:FACTORS) for(double multiplier:List.of(.9,1.1)) {
            Map<String,Double> modified=new LinkedHashMap<>(base);
            modified.put(factor,base.get(factor)*multiplier);
            Map<String,Double> normalized=weights("custom",modified);
            Solution result=exact(rank(sites,normalized),request.stationCount(),request.minimumSpacingKm());
            Set<String> union=new HashSet<>(baseline.siteIds());union.addAll(result.siteIds());
            Set<String> intersection=new HashSet<>(baseline.siteIds());intersection.retainAll(result.siteIds());
            variants.add(new Variation(factor,multiplier,normalized,result.siteIds(),union.isEmpty()?1:(double)intersection.size()/union.size()));
            result.siteIds().forEach(id->counts.merge(id,1,Integer::sum));
        }
        return new Sensitivity(variants.size(),List.copyOf(variants),Collections.unmodifiableMap(counts),
            "Selection counts across eight one-factor-at-a-time ±10% weight perturbations; not probabilities or confidence intervals. Zero weights remain zero.");
    }
}
