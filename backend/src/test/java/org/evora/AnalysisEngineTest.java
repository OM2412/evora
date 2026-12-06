package org.evora;

import static org.junit.jupiter.api.Assertions.*;
import static org.evora.Model.*;
import java.util.*;
import org.junit.jupiter.api.Test;

class AnalysisEngineTest {
    final AnalysisEngine engine=new AnalysisEngine();
    Site site(String id,double lon,double score) {return new Site(id,id,"fixture",0,lon,score,score,score,score);}
    List<ScoredSite> rank(List<Site> sites) {return engine.rank(sites,engine.weights("balanced",null));}
    @Test void normalizedContributionsAndValidation() {
        var w=engine.weights("custom",Map.of("demand",35.,"accessibility",25.,"chargingGap",25.,"renewable",15.));
        assertEquals(1,w.values().stream().mapToDouble(Double::doubleValue).sum(),1e-12);
        var scored=rank(List.of(new Site("A","A","test",0,0,100,80,60,40))).getFirst();
        assertEquals(76,scored.overallScore(),1e-10);
        assertEquals(scored.overallScore(),scored.contributions().values().stream().mapToDouble(Double::doubleValue).sum(),1e-12);
        for(Double bad:List.of(-1.,Double.NaN,Double.POSITIVE_INFINITY))
            assertThrows(IllegalArgumentException.class,()->engine.weights("custom",Map.of("demand",bad,"accessibility",1.,"chargingGap",1.,"renewable",1.)));
        assertThrows(IllegalArgumentException.class,()->engine.weights("invalid",null));
        assertThrows(IllegalArgumentException.class,()->engine.weights("custom",Map.of("demand",0.,"accessibility",0.,"chargingGap",0.,"renewable",0.)));
        assertThrows(IllegalArgumentException.class,()->engine.weights("balanced",Map.of()));
    }
    @Test void exactBeatsGreedyWhenCentralSiteBlocksTwoSites() {
        var ranked=rank(List.of(site("A",0,100),site("B",-.01,80),site("C",.01,80)));
        assertEquals(1,engine.greedy(ranked,2,1.5).objective().count());
        assertEquals(List.of("B","C"),engine.exact(ranked,2,1.5).siteIds());
    }
    @Test void exactImprovesScoreAtSameCount() {
        var ranked=rank(List.of(site("A",0,100),site("B",-.01,90),site("C",.01,90),site("D",.1,1)));
        var greedy=engine.greedy(ranked,2,1.5);var exact=engine.exact(ranked,2,1.5);
        assertEquals(2,greedy.objective().count());assertEquals(2,exact.objective().count());
        assertEquals(101,greedy.objective().totalSuitability(),1e-10);assertEquals(180,exact.objective().totalSuitability(),1e-10);
    }
    @Test void stableTiesZeroSpacingAndInfeasibleTarget() {
        var ranked=rank(List.of(site("B",0,80),site("A",0,80)));
        assertEquals("A",ranked.getFirst().site().id());
        assertEquals(List.of("A","B"),engine.exact(ranked,2,0).siteIds());
        assertEquals(List.of("A"),engine.exact(ranked,2,1).siteIds());
        assertNull(engine.exact(ranked,1,1).objective().minPairDistanceKm());
        assertThrows(IllegalArgumentException.class,()->engine.exact(ranked,0,1));
        assertThrows(IllegalArgumentException.class,()->engine.exact(ranked,2,Double.NaN));
    }
    @Test void distancesAreFiniteSymmetricAndSpherical() {
        var a=site("A",0,50);var b=site("B",1,50);
        assertEquals(0,AnalysisEngine.distance(a,a));
        assertEquals(111.19508,AnalysisEngine.distance(a,b),.0001);
        assertEquals(AnalysisEngine.distance(a,b),AnalysisEngine.distance(b,a),1e-12);
        assertTrue(Double.isFinite(AnalysisEngine.distance(a,site("Z",180,50))));
    }
    @Test void exactMatchesIndependentExhaustiveOracleAndInputPermutation() {
        Random random=new Random(2412);
        for(int trial=0;trial<100;trial++) {
            List<Site> sites=new ArrayList<>();
            for(int i=0;i<8;i++) sites.add(site("S"+i,random.nextDouble()*.1,random.nextInt(101)));
            int count=1+random.nextInt(5);double spacing=random.nextDouble()*5;
            int bestCount=-1;double bestScore=-1;
            for(int mask=0;mask<(1<<sites.size());mask++) {
                int size=Integer.bitCount(mask);if(size>count)continue;
                boolean valid=true;double score=0;
                for(int i=0;i<sites.size();i++) if((mask&(1<<i))!=0) {
                    // All factors equal; weighted score equals that value independently of engine.rank.
                    score+=sites.get(i).demandScore();
                    for(int j=0;j<i;j++) if((mask&(1<<j))!=0) {
                        // At latitude zero, great-circle distance on this short interval is R * delta-longitude.
                        double d=6371.0088*Math.toRadians(Math.abs(sites.get(i).longitude()-sites.get(j).longitude()));
                        if(d<spacing) valid=false;
                    }
                }
                if(valid && (size>bestCount || size==bestCount && score>bestScore)) {bestCount=size;bestScore=score;}
            }
            var actual=engine.exact(rank(sites),count,spacing);
            assertEquals(bestCount,actual.objective().count());assertEquals(bestScore,actual.objective().totalSuitability(),1e-9);
            Collections.shuffle(sites,random);
            assertEquals(actual,engine.exact(rank(sites),count,spacing));
        }
    }
    @Test void reportIsRepeatableAndSensitivityIsNotAProbability() {
        var sites=List.of(site("A",0,80),site("B",.1,70));
        var dataset=new DatasetInfo("test","test","DEMONSTRATION","digest","fixture","test",null,List.of("demo"),sites);
        var request=new Scenario("test",2,1.,"balanced",null,true);
        var first=engine.analyze(dataset,request);
        assertEquals(first,engine.analyze(dataset,request));
        assertEquals(8,first.sensitivity().scenarioCount());
        assertEquals(8,first.sensitivity().selectionCounts().get("A"));
        assertEquals("CAPACITY_SHORTFALL",engine.analyze(dataset,new Scenario("test",3,1.,"balanced",null,false)).selectionStatus());
        assertThrows(IllegalArgumentException.class,()->engine.analyze(dataset,new Scenario("wrong",2,1.,"balanced",null,false)));
    }
    @Test void invalidDatasetFailsClosed() {
        var duplicate=List.of(site("A",0,80),site("A",1,70));
        assertThrows(IllegalArgumentException.class,()->DatasetRepository.validate(new Dataset("a","a","demo","s","r",null,List.of(),duplicate)));
        assertThrows(IllegalArgumentException.class,()->DatasetRepository.validate(new Dataset("a","a","demo","s","r",null,List.of(),List.of(site("A",0,101)))));
    }
}
