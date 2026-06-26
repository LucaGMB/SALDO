package com.saldo.attachment.controller;

import com.saldo.attachment.dto.AttachmentDto;
import com.saldo.attachment.dto.PresignedUrlResponse;
import com.saldo.attachment.service.AttachmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class AttachmentController {

    private final AttachmentService attachmentService;

    @GetMapping("/api/debts/{debtId}/attachments")
    public ResponseEntity<List<AttachmentDto>> listForDebt(@PathVariable UUID debtId) {
        return ResponseEntity.ok(attachmentService.listForDebt(debtId));
    }

    @PostMapping("/api/debts/{debtId}/attachments/presign")
    public ResponseEntity<PresignedUrlResponse> presignForDebt(
            @PathVariable UUID debtId,
            @RequestParam String filename,
            @RequestParam String contentType,
            @RequestParam long fileSizeBytes) {
        return ResponseEntity.ok(attachmentService.initiateUploadForDebt(debtId, filename, contentType, fileSizeBytes));
    }

    @GetMapping("/api/payments/{paymentId}/attachments")
    public ResponseEntity<List<AttachmentDto>> listForPayment(@PathVariable UUID paymentId) {
        return ResponseEntity.ok(attachmentService.listForPayment(paymentId));
    }

    @PostMapping("/api/payments/{paymentId}/attachments/presign")
    public ResponseEntity<PresignedUrlResponse> presignForPayment(
            @PathVariable UUID paymentId,
            @RequestParam String filename,
            @RequestParam String contentType,
            @RequestParam long fileSizeBytes) {
        return ResponseEntity.ok(attachmentService.initiateUploadForPayment(paymentId, filename, contentType, fileSizeBytes));
    }

    @GetMapping("/api/attachments/{id}/download-url")
    public ResponseEntity<String> getDownloadUrl(@PathVariable UUID id) {
        return ResponseEntity.ok(attachmentService.getDownloadUrl(id));
    }

    @DeleteMapping("/api/attachments/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        attachmentService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
