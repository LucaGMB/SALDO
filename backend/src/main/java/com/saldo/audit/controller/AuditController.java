package com.saldo.audit.controller;

import com.saldo.audit.dto.AuditLogDto;
import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.payment.repository.PaymentRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@Tag(name = "Audit", description = "Endpoints for querying audit logs of entities")
@RestController
@RequestMapping("/api/v1/audit")
@RequiredArgsConstructor
public class AuditController {

    private final AuditService auditService;
    private final SecurityUtils securityUtils;
    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final ContactRepository contactRepository;

    @Operation(summary = "Get audit log for entity",
            description = "Returns a paginated audit log for a specific entity (DEBT, PAYMENT, or CONTACT).")
    @ApiResponse(responseCode = "200", description = "Paginated audit log")
    @ApiResponse(responseCode = "400", description = "Invalid entity type")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "Audit log not found")
    @GetMapping
    public ResponseEntity<PageResponse<AuditLogDto>> getForEntity(
            @RequestParam @Parameter(description = "Entity type: DEBT, PAYMENT, or CONTACT") String entityType,
            @RequestParam @Parameter(description = "Entity ID") UUID entityId,
            @RequestParam(defaultValue = "0") @Parameter(description = "Page number (0-indexed)") int page,
            @RequestParam(defaultValue = "50") @Parameter(description = "Page size") int size) {
        var user = securityUtils.getCurrentUser();
        verifyAccess(entityType.toUpperCase(), entityId, user);
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(auditService.getForEntityPaged(entityType.toUpperCase(), entityId, pageable));
    }

    private void verifyAccess(String entityType, UUID entityId, com.saldo.user.model.User user) {
        switch (entityType) {
            case "DEBT" ->
                debtRepository.findByIdForUser(entityId, user)
                    .orElseThrow(() -> new ResourceNotFoundException("Auditoría no encontrada"));
            case "PAYMENT" ->
                paymentRepository.findById(entityId)
                    .ifPresent(p -> debtRepository.findByIdForUser(p.getDebt().getId(), user)
                        .orElseThrow(() -> new ResourceNotFoundException("Auditoría no encontrada")));
            case "CONTACT" ->
                contactRepository.findByIdAndOwner(entityId, user)
                    .orElseThrow(() -> new ResourceNotFoundException("Auditoría no encontrada"));
            default ->
                throw new ResourceNotFoundException("Auditoría no encontrada");
        }
    }
}
