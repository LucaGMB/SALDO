package com.saldo.attachment.repository;

import com.saldo.attachment.model.Attachment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AttachmentRepository extends JpaRepository<Attachment, UUID> {

    List<Attachment> findByDebtId(UUID debtId);

    List<Attachment> findByPaymentId(UUID paymentId);

    boolean existsByPaymentId(UUID paymentId);
}
