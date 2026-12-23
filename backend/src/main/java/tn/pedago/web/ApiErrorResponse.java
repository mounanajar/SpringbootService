package tn.pedago.web;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

@Schema(description = "Standard error returned by the API")
public record ApiErrorResponse(
        @Schema(description = "Stable machine-readable error code", example = "VALIDATION_ERROR")
        String error_code,
        @Schema(description = "Human-readable explanation of the error",
                example = "email: must be a well-formed email address")
        String message,
        @Schema(description = "Suggested next step", example = "Check the submitted data and retry if needed.")
        String hint,
        @Schema(description = "Request identifier for support and server-log correlation", example = "req_4f2910")
        String request_id,
        @Schema(description = "Detailed error message; currently matches message", example = "Request validation failed")
        String detail,
        @Schema(description = "UTC timestamp when the error response was generated")
        Instant timestamp
) {}
