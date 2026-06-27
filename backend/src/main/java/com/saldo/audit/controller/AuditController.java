package com.saldo.audit.controller;

import com.saldo.audit.dto.AuditLogDto;
import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.user.model.User;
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

@RestController
@RequestMapping("/api/audit")
@RequiredArgsConstructor
public class AuditController {

    private final AuditService auditService;
    private final SecurityUtils securityUtils;
    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;

    @GetMapping
    public ResponseEntity<PageResponse<AuditLogDto>> getForEntity(
            @RequestParam String entityType,
            @RequestParam UUID entityId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {

        User user = securityUtils.getCurrentUser();

        if ("DEBT".equalsIgnoreCase(entityType)) {
            debtRepository.findByIdForUser(entityId, user)
                    .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        } else if ("PAYMENT".equalsIgnoreCase(entityType)) {
            Payment payment = paymentRepository.findById(entityId)
                    .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
            debtRepository.findByIdForUser(payment.getDebt().getId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
        }

        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(auditService.getForEntityPaged(entityType.toUpperCase(), entityId, pageable));
    }
}
