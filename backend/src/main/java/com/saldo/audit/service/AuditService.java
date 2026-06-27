package com.saldo.audit.service;

import com.saldo.audit.dto.AuditLogDto;
import com.saldo.audit.model.AuditLog;
import com.saldo.audit.repository.AuditLogRepository;
import com.saldo.common.dto.PageResponse;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public void log(User actor, String entityType, UUID entityId,
                    String fieldName, String oldValue, String newValue, String action) {
        log(actor.getId(), resolveActorName(actor), entityType, entityId, fieldName, oldValue, newValue, action);
    }

    public void logSystem(String entityType, UUID entityId,
                          String fieldName, String oldValue, String newValue, String action) {
        log(null, "SISTEMA", entityType, entityId, fieldName, oldValue, newValue, action);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void log(UUID actorId, String actorName, String entityType, UUID entityId,
                    String fieldName, String oldValue, String newValue, String action) {
        auditLogRepository.save(
                AuditLog.builder()
                        .actorId(actorId)
                        .actorName(actorName)
                        .entityType(entityType)
                        .entityId(entityId)
                        .fieldName(fieldName)
                        .oldValue(oldValue)
                        .newValue(newValue)
                        .action(action)
                        .build()
        );
    }

    @Transactional(readOnly = true)
    public List<AuditLogDto> getForEntity(String entityType, UUID entityId) {
        return auditLogRepository
                .findByEntityTypeAndEntityIdOrderByCreatedAtDesc(entityType, entityId)
                .stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogDto> getForEntityPaged(String entityType, UUID entityId, Pageable pageable) {
        return PageResponse.from(
                auditLogRepository.findByEntityTypeAndEntityId(entityType, entityId, pageable)
                                  .map(this::toDto)
        );
    }

    public static String resolveActorName(User user) {
        String name = user.getDisplayName();
        return (name != null && !name.isBlank()) ? name : user.getEmail();
    }

    private AuditLogDto toDto(AuditLog log) {
        return new AuditLogDto(
                log.getId(),
                log.getActorId(),
                log.getActorName(),
                log.getEntityType(),
                log.getEntityId(),
                log.getFieldName(),
                log.getOldValue(),
                log.getNewValue(),
                log.getAction(),
                log.getCreatedAt()
        );
    }
}
