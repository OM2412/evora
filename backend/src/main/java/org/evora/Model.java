package org.evora;

import java.util.List;
import java.util.Map;
import jakarta.validation.constraints.*;

public final class Model {
    private Model() {}
    public record Site(String id, String name, String area, double latitude, double longitude,
                       double demandScore, double accessibilityScore, double chargingGapScore, double renewableScore) {
        public double factor(String key) {
            return switch (key) {
                case "demand" -> demandScore;
                case "accessibility" -> accessibilityScore;
                case "chargingGap" -> chargingGapScore;
                case "renewable" -> renewableScore;
                default -> throw new IllegalArgumentException("Unknown factor: " + key);
            };
        }
    }
    public record Dataset(String id, String label, String dataClass, String source, String sourceRevision,
                          String verifiedAt, List<String> notes, List<Site> sites) {}
    public record DatasetInfo(String id, String label, String dataClass, String sha256, String source,
                              String sourceRevision, String verifiedAt, List<String> notes, List<Site> sites) {}
    public record Scenario(
        @NotBlank String datasetId,
        @NotNull @Min(1) @Max(20) Integer stationCount,
        @NotNull @DecimalMin("0.0") @DecimalMax("100.0") Double minimumSpacingKm,
        @NotBlank String profile,
        Map<String, Double> customWeights,
        @NotNull Boolean sensitivity
    ) {}
    public record ScoredSite(Site site, double overallScore, Map<String, Double> contributions, int rank) {}
    public record Objective(int count, double totalSuitability, double meanSuitability, Double minPairDistanceKm) {}
    public record Solution(List<String> siteIds, Objective objective) {}
    public record Variation(String factor, double multiplier, Map<String, Double> normalizedWeights,
                            List<String> selectedSiteIds, double jaccardOverlap) {}
    public record Sensitivity(int scenarioCount, List<Variation> variations, Map<String, Integer> selectionCounts,
                              String interpretation) {}
    public record Report(String algorithmVersion, DatasetInfo dataset, Scenario request,
                         Map<String, Double> normalizedWeights, List<ScoredSite> rankedSites,
                         Solution exact, Solution greedy, Double sameCountScoreGain,
                         String selectionStatus, List<String> warnings, Sensitivity sensitivity) {}
}
