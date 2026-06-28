package com.saldo.attachment.controller;

import com.saldo.attachment.dto.AttachmentDto;
import com.saldo.attachment.dto.PresignedUrlResponse;
import com.saldo.attachment.service.AttachmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Tag(name = "Attachments", description = "Endpoints for managing file attachments on debts and payments")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class AttachmentController {

    private final AttachmentService attachmentService;

    @Operation(summary = "List attachments for debt",
            description = "Returns all attachments for a specific debt.")
    @ApiResponse(responseCode = "200", description = "List of attachments")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @GetMapping("/debts/{debtId}/attachments")
    public ResponseEntity<List<AttachmentDto>> listForDebt(@PathVariable @Parameter(description = "Debt ID") UUID debtId) {
        return ResponseEntity.ok(attachmentService.listForDebt(debtId));
    }

    @Operation(summary = "Initiate upload for debt attachment",
            description = "Returns a presigned URL for uploading a file attachment to a debt.")
    @ApiResponse(responseCode = "200", description = "Presigned upload URL")
    @ApiResponse(responseCode = "400", description = "Invalid file parameters")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Debt not found")
    @PostMapping("/debts/{debtId}/attachments/uploads")
    public ResponseEntity<PresignedUrlResponse> presignForDebt(
            @PathVariable @Parameter(description = "Debt ID") UUID debtId,
            @RequestParam @Parameter(description = "Original filename") String filename,
            @RequestParam @Parameter(description = "MIME content type") String contentType,
            @RequestParam @Parameter(description = "File size in bytes") long fileSizeBytes) {
        return ResponseEntity.ok(attachmentService.initiateUploadForDebt(debtId, filename, contentType, fileSizeBytes));
    }

    @Operation(summary = "List attachments for payment",
            description = "Returns all attachments for a specific payment.")
    @ApiResponse(responseCode = "200", description = "List of attachments")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Payment not found")
    @GetMapping("/payments/{paymentId}/attachments")
    public ResponseEntity<List<AttachmentDto>> listForPayment(@PathVariable @Parameter(description = "Payment ID") UUID paymentId) {
        return ResponseEntity.ok(attachmentService.listForPayment(paymentId));
    }

    @Operation(summary = "Initiate upload for payment attachment",
            description = "Returns a presigned URL for uploading a file attachment to a payment.")
    @ApiResponse(responseCode = "200", description = "Presigned upload URL")
    @ApiResponse(responseCode = "400", description = "Invalid file parameters")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Payment not found")
    @PostMapping("/payments/{paymentId}/attachments/uploads")
    public ResponseEntity<PresignedUrlResponse> presignForPayment(
            @PathVariable @Parameter(description = "Payment ID") UUID paymentId,
            @RequestParam @Parameter(description = "Original filename") String filename,
            @RequestParam @Parameter(description = "MIME content type") String contentType,
            @RequestParam @Parameter(description = "File size in bytes") long fileSizeBytes) {
        return ResponseEntity.ok(attachmentService.initiateUploadForPayment(paymentId, filename, contentType, fileSizeBytes));
    }

    @Operation(summary = "Get download URL for attachment",
            description = "Returns a presigned download URL for a specific attachment.")
    @ApiResponse(responseCode = "200", description = "Download URL")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Attachment not found")
    @GetMapping("/attachments/{id}/download")
    public ResponseEntity<String> getDownloadUrl(@PathVariable @Parameter(description = "Attachment ID") UUID id) {
        return ResponseEntity.ok(attachmentService.getDownloadUrl(id));
    }

    @Operation(summary = "Delete attachment",
            description = "Permanently deletes an attachment by its ID.")
    @ApiResponse(responseCode = "204", description = "Attachment deleted")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Attachment not found")
    @DeleteMapping("/attachments/{id}")
    public ResponseEntity<Void> delete(@PathVariable @Parameter(description = "Attachment ID") UUID id) {
        attachmentService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
