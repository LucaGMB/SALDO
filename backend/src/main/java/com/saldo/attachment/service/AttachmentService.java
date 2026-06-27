package com.saldo.attachment.service;

import com.saldo.attachment.dto.AttachmentDto;
import com.saldo.attachment.dto.PresignedUrlResponse;
import com.saldo.attachment.model.Attachment;
import com.saldo.attachment.repository.AttachmentRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.debt.model.Debt;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AttachmentService {

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"
    );

    private final AttachmentRepository attachmentRepository;
    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final AuditService auditService;
    private final SecurityUtils securityUtils;

    @Autowired(required = false)
    private MinioService minioService;

    @Value("${app.minio.max-file-size-mb:10}")
    private long maxFileSizeMb;

    @Transactional
    public PresignedUrlResponse initiateUploadForDebt(UUID debtId, String filename,
                                                      String contentType, long fileSizeBytes) {
        assertMinioAvailable();
        User user = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(debtId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));

        validateFile(contentType, fileSizeBytes);

        String key = "debts/" + debtId + "/" + UUID.randomUUID() + "/" + filename;
        String uploadUrl = minioService.generatePresignedPutUrl(key, contentType);

        Attachment attachment = attachmentRepository.save(Attachment.builder()
                .debt(debt)
                .fileKey(key)
                .originalFilename(filename)
                .contentType(contentType)
                .fileSizeBytes(fileSizeBytes)
                .uploadedBy(user)
                .build());

        auditService.log(user.getId(), "ATTACHMENT", attachment.getId(), "fileKey", null, key, "CREATE");
        return new PresignedUrlResponse(attachment.getId(), uploadUrl, key);
    }

    @Transactional
    public PresignedUrlResponse initiateUploadForPayment(UUID paymentId, String filename,
                                                         String contentType, long fileSizeBytes) {
        assertMinioAvailable();
        User user = securityUtils.getCurrentUser();
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
        Debt debt = payment.getDebt();
        debtRepository.findByIdForUser(debt.getId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));

        validateFile(contentType, fileSizeBytes);

        String key = "payments/" + paymentId + "/" + UUID.randomUUID() + "/" + filename;
        String uploadUrl = minioService.generatePresignedPutUrl(key, contentType);

        Attachment attachment = attachmentRepository.save(Attachment.builder()
                .payment(payment)
                .fileKey(key)
                .originalFilename(filename)
                .contentType(contentType)
                .fileSizeBytes(fileSizeBytes)
                .uploadedBy(user)
                .build());

        auditService.log(user.getId(), "ATTACHMENT", attachment.getId(), "fileKey", null, key, "CREATE");
        return new PresignedUrlResponse(attachment.getId(), uploadUrl, key);
    }

    @Transactional(readOnly = true)
    public String getDownloadUrl(UUID attachmentId) {
        assertMinioAvailable();
        User user = securityUtils.getCurrentUser();
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Archivo adjunto no encontrado"));
        if (attachment.getDebt() != null) {
            debtRepository.findByIdForUser(attachment.getDebt().getId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Archivo adjunto no encontrado"));
        } else if (attachment.getPayment() != null) {
            debtRepository.findByIdForUser(attachment.getPayment().getDebt().getId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Archivo adjunto no encontrado"));
        }
        return minioService.generatePresignedGetUrl(attachment.getFileKey());
    }

    @Transactional(readOnly = true)
    public List<AttachmentDto> listForDebt(UUID debtId) {
        User user = securityUtils.getCurrentUser();
        debtRepository.findByIdForUser(debtId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));
        return attachmentRepository.findByDebtId(debtId).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<AttachmentDto> listForPayment(UUID paymentId) {
        User user = securityUtils.getCurrentUser();
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
        debtRepository.findByIdForUser(payment.getDebt().getId(), user)
                .orElseThrow(() -> new ResourceNotFoundException("Pago no encontrado"));
        return attachmentRepository.findByPaymentId(paymentId).stream().map(this::toDto).toList();
    }

    @Transactional
    public void delete(UUID attachmentId) {
        User user = securityUtils.getCurrentUser();
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Archivo adjunto no encontrado"));
        if (attachment.getDebt() != null) {
            debtRepository.findByIdForUser(attachment.getDebt().getId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Archivo adjunto no encontrado"));
        } else if (attachment.getPayment() != null) {
            debtRepository.findByIdForUser(attachment.getPayment().getDebt().getId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Archivo adjunto no encontrado"));
        }
        if (minioService != null) {
            minioService.deleteObject(attachment.getFileKey());
        }
        auditService.log(user.getId(), "ATTACHMENT", attachmentId, "status", null, "DELETED", "DELETE");
        attachmentRepository.delete(attachment);
    }

    private void validateFile(String contentType, long fileSizeBytes) {
        if (!ALLOWED_TYPES.contains(contentType)) {
            throw new BadRequestException("Tipo de archivo no permitido: " + contentType);
        }
        if (fileSizeBytes > maxFileSizeMb * 1024 * 1024) {
            throw new BadRequestException("El archivo supera el tamaño máximo de " + maxFileSizeMb + " MB");
        }
    }

    private void assertMinioAvailable() {
        if (minioService == null) {
            throw new BadRequestException("El servicio de almacenamiento no está disponible");
        }
    }

    private AttachmentDto toDto(Attachment a) {
        return new AttachmentDto(
                a.getId(),
                a.getDebt() != null ? a.getDebt().getId() : null,
                a.getPayment() != null ? a.getPayment().getId() : null,
                a.getOriginalFilename(),
                a.getContentType(),
                a.getFileSizeBytes(),
                a.getUploadedBy() != null ? a.getUploadedBy().getId() : null,
                a.getCreatedAt()
        );
    }
}
