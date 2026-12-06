package org.evora;

import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;
import static org.evora.Model.*;

@RestController
@RequestMapping("/api/v1")
public class ApiController {
    private final DatasetRepository repository;
    private final AnalysisEngine engine=new AnalysisEngine();
    public ApiController(DatasetRepository repository) { this.repository=repository; }
    @GetMapping("/dataset") public DatasetInfo dataset() {return repository.get();}
    @PostMapping("/analysis") public Report analysis(@Valid @RequestBody Scenario request) {
        return engine.analyze(repository.get(),request);
    }
}

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(IllegalArgumentException.class)
    ProblemDetail invalid(IllegalArgumentException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,e.getMessage());
    }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalidFields(MethodArgumentNotValidException e) {
        String fields=e.getBindingResult().getFieldErrors().stream().map(f->f.getField()+": "+f.getDefaultMessage()).distinct().sorted().reduce((a,b)->a+"; "+b).orElse("Invalid input");
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,fields);
    }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ProblemDetail malformed() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,"Malformed JSON, unsupported field, or incorrect value type");
    }
}
