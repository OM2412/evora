package org.evora;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import org.springframework.stereotype.Component;
import static org.evora.Model.*;

@Component
public final class DatasetRepository {
    private final DatasetInfo dataset;
    public DatasetRepository(ObjectMapper mapper) throws IOException, NoSuchAlgorithmException {
        try (var stream = getClass().getResourceAsStream("/dataset.json")) {
            if (stream == null) throw new IOException("Dataset is missing");
            byte[] bytes = stream.readAllBytes();
            Dataset parsed = mapper.readValue(bytes, Dataset.class);
            validate(parsed);
            dataset = new DatasetInfo(parsed.id(), parsed.label(), parsed.dataClass(),
                HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)),
                parsed.source(), parsed.sourceRevision(), parsed.verifiedAt(),
                List.copyOf(parsed.notes()), List.copyOf(parsed.sites()));
        }
    }
    public DatasetInfo get() { return dataset; }
    static void validate(Dataset dataset) {
        if (dataset == null || dataset.id() == null || dataset.id().isBlank() ||
            dataset.sites() == null || dataset.sites().isEmpty() || dataset.sites().size() > 20)
            throw new IllegalArgumentException("Dataset must have an ID and 1–20 sites");
        Set<String> ids = new HashSet<>();
        for (Site site : dataset.sites()) {
            if (site == null || site.id() == null || site.id().isBlank() || !ids.add(site.id()))
                throw new IllegalArgumentException("Site IDs must be present and unique");
            if (site.name() == null || site.name().isBlank() || site.area() == null ||
                !Double.isFinite(site.latitude()) || Math.abs(site.latitude()) > 90 ||
                !Double.isFinite(site.longitude()) || Math.abs(site.longitude()) > 180)
                throw new IllegalArgumentException("Invalid site location");
            for (String key : AnalysisEngine.FACTORS) {
                double score = site.factor(key);
                if (!Double.isFinite(score) || score < 0 || score > 100)
                    throw new IllegalArgumentException("Factor scores must be finite in [0,100]");
            }
        }
    }
}
