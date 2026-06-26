package com.saldo.audit.controller;

import com.saldo.audit.dto.AuditLogDto;
import com.saldo.audit.service.AuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/audit")
@RequiredArgsConstructor
public class AuditController {

    private final AuditService auditService;

    @GetMapping
    public ResponseEntity<List<AuditLogDto>> getForEntity(
            @RequestParam String entityType,
            @RequestParam UUID entityId) {
        return ResponseEntity.ok(auditService.getForEntity(entityType.toUpperCase(), entityId));
    }
}
