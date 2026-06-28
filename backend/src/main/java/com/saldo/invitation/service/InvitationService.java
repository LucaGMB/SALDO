package com.saldo.invitation.service;

import com.saldo.audit.service.AuditService;
import com.saldo.common.SecurityUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.invitation.dto.CreateInvitationRequest;
import com.saldo.invitation.dto.InvitationDto;
import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class InvitationService {

    private static final int TOKEN_BYTES = 32;
    private static final int EXPIRY_DAYS = 7;

    private final InvitationRepository invitationRepository;
    private final DebtRepository debtRepository;
    private final ContactRepository contactRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final SecurityUtils securityUtils;

    @Transactional
    public InvitationDto create(CreateInvitationRequest req) {
        User sender = securityUtils.getCurrentUser();
        Debt debt = debtRepository.findByIdForUser(req.debtId(), sender)
                .orElseThrow(() -> new ResourceNotFoundException("Deuda no encontrada"));

        String normalizedEmail = req.invitedEmail() != null ? req.invitedEmail().toLowerCase() : null;
        if (normalizedEmail != null) {
            if (invitationRepository.existsByDebtAndInvitedEmailAndStatus(debt, normalizedEmail, InvitationStatus.PENDIENTE)) {
                throw new BadRequestException("Ya existe una invitación pendiente para este email en esta deuda");
            }
        }

        String token = generateToken();

        Invitation invitation = invitationRepository.save(Invitation.builder()
                .debt(debt)
                .invitedBy(sender)
                .invitedEmail(normalizedEmail)
                .token(token)
                .status(InvitationStatus.PENDIENTE)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(EXPIRY_DAYS))
                .build());

        auditService.log(sender, "INVITATION", invitation.getId(), "status",
                null, InvitationStatus.PENDIENTE.name(), "CREATE");
        return toDto(invitation);
    }

    @Transactional(readOnly = true)
    public InvitationDto getByToken(String token) {
        Invitation invitation = invitationRepository.findByToken(token)
                .orElseThrow(() -> new ResourceNotFoundException("Invitación no encontrada"));
        return toDto(invitation);
    }

    @Transactional
    public InvitationDto accept(String token) {
        User acceptor = securityUtils.getCurrentUser();
        Invitation invitation = invitationRepository.findByToken(token)
                .orElseThrow(() -> new ResourceNotFoundException("Invitación no encontrada"));

        assertOwner(invitation, acceptor);
        assertResponsable(invitation);

        invitation.setStatus(InvitationStatus.ACEPTADA);
        invitation.setAcceptedBy(acceptor);
        invitation.setRespondedAt(OffsetDateTime.now(ZoneOffset.UTC));
        invitationRepository.save(invitation);

        auditService.log(acceptor, "INVITATION", invitation.getId(), "status",
                InvitationStatus.PENDIENTE.name(), InvitationStatus.ACEPTADA.name(), "STATUS_CHANGE");

        if (invitation.getContact() != null) {
            Contact contact = invitation.getContact();
            contact.setLinkedUser(acceptor);
            contactRepository.save(contact);
            auditService.log(acceptor, "CONTACT", contact.getId(),
                    "linkedUser", null, acceptor.getId().toString(), "LINK");

            User sender = invitation.getInvitedBy();
            boolean alreadyHasMirror = contactRepository.findByOwnerAndLinkedUser(acceptor, sender).isPresent();
            if (!alreadyHasMirror) {
                Contact mirror = Contact.builder()
                        .owner(acceptor)
                        .linkedUser(sender)
                        .firstName(sender.getDisplayName())
                        .autoAcceptDebts(false)
                        .build();
                Contact savedMirror = contactRepository.save(mirror);
                auditService.log(acceptor, "CONTACT", savedMirror.getId(), "status", null, "CREATED", "CREATE");
            }
        } else {
            Debt debt = invitation.getDebt();
            linkAcceptorToDebt(debt, acceptor);
            debt.setStatus(DebtStatus.ACTIVA);
            debtRepository.save(debt);
            auditService.log(acceptor, "DEBT", debt.getId(), "status",
                    DebtStatus.ACTIVA.name(), DebtStatus.ACTIVA.name(), "STATUS_CHANGE");
        }

        return toDto(invitation);
    }

    @Transactional
    public InvitationDto decline(String token) {
        User decliner = securityUtils.getCurrentUser();
        Invitation invitation = invitationRepository.findByToken(token)
                .orElseThrow(() -> new ResourceNotFoundException("Invitación no encontrada"));

        assertOwner(invitation, decliner);
        assertResponsable(invitation);

        invitation.setStatus(InvitationStatus.RECHAZADA);
        invitation.setRespondedAt(OffsetDateTime.now(ZoneOffset.UTC));
        invitationRepository.save(invitation);

        auditService.log(decliner, "INVITATION", invitation.getId(), "status",
                InvitationStatus.PENDIENTE.name(), InvitationStatus.RECHAZADA.name(), "STATUS_CHANGE");
        return toDto(invitation);
    }

    @Transactional
    public void cancel(UUID invitationId) {
        User user = securityUtils.getCurrentUser();
        Invitation invitation = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResourceNotFoundException("Invitación no encontrada"));

        if (!invitation.getInvitedBy().getId().equals(user.getId())) {
            throw new BadRequestException("Solo el remitente puede cancelar la invitación");
        }
        if (invitation.getStatus() != InvitationStatus.PENDIENTE) {
            throw new BadRequestException("Solo se pueden cancelar invitaciones pendientes");
        }

        invitation.setStatus(InvitationStatus.CANCELADA);
        invitationRepository.save(invitation);
        auditService.log(user, "INVITATION", invitationId, "status",
                InvitationStatus.PENDIENTE.name(), InvitationStatus.CANCELADA.name(), "STATUS_CHANGE");
    }

    @Transactional(readOnly = true)
    public List<InvitationDto> listSent() {
        User user = securityUtils.getCurrentUser();
        return invitationRepository.findByInvitedByOrderByCreatedAtDesc(user)
                .stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<InvitationDto> listSentPaged(Pageable pageable) {
        User user = securityUtils.getCurrentUser();
        return PageResponse.from(
                invitationRepository.findByInvitedBy(user, pageable).map(this::toDto)
        );
    }

    @Transactional(readOnly = true)
    public List<InvitationDto> listReceived() {
        User user = securityUtils.getCurrentUser();
        return invitationRepository.findByInvitedUserOrderByCreatedAtDesc(user)
                .stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<InvitationDto> listReceivedPaged(Pageable pageable) {
        User user = securityUtils.getCurrentUser();
        return PageResponse.from(
                invitationRepository.findByInvitedUser(user, pageable).map(this::toDto)
        );
    }

    private void assertOwner(Invitation invitation, User user) {
        if (invitation.getInvitedUser() == null
                || !invitation.getInvitedUser().getId().equals(user.getId())) {
            throw new BadRequestException("Esta invitación no está dirigida a ti");
        }
    }

    private void assertResponsable(Invitation invitation) {
        if (invitation.getStatus() != InvitationStatus.PENDIENTE) {
            throw new BadRequestException("Esta invitación ya fue respondida");
        }
        if (invitation.getExpiresAt().isBefore(OffsetDateTime.now(ZoneOffset.UTC))) {
            invitation.setStatus(InvitationStatus.EXPIRADA);
            invitationRepository.save(invitation);
            throw new BadRequestException("La invitación ha expirado");
        }
    }

    private void linkAcceptorToDebt(Debt debt, User acceptor) {
        if (debt.getDebtorUser() == null && debt.getDebtorContact() != null) {
            debt.setDebtorUser(acceptor);
            debt.setDebtorContact(null);
        } else if (debt.getCreditorUser() == null && debt.getCreditorContact() != null) {
            debt.setCreditorUser(acceptor);
            debt.setCreditorContact(null);
        }
    }

    private String generateToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    public InvitationDto toDto(Invitation inv) {
        String type = inv.getDebt() != null ? "DEBT" : "CONTACT";

        String contactName = null;
        String debtDescription = null;
        java.math.BigDecimal debtAmount = null;
        String debtCurrency = null;
        String debtRole = null;

        if (inv.getContact() != null) {
            var c = inv.getContact();
            contactName = c.getFirstName()
                    + (c.getLastName() != null ? " " + c.getLastName() : "")
                    + (c.getNickname() != null ? " \"" + c.getNickname() + "\"" : "");
        }

        if (inv.getDebt() != null) {
            var d = inv.getDebt();
            debtDescription = d.getDescription();
            debtAmount = d.getOriginalAmount();
            debtCurrency = d.getOriginalCurrency();

            User recipient = inv.getInvitedUser();
            if (recipient != null) {
                boolean recipientIsCreditor =
                        (d.getCreditorContact() != null && d.getCreditorContact().getLinkedUser() != null
                                && d.getCreditorContact().getLinkedUser().getId().equals(recipient.getId()))
                        || (d.getCreditorUser() != null && d.getCreditorUser().getId().equals(recipient.getId()));
                debtRole = recipientIsCreditor ? "CREDITOR" : "DEBTOR";
            }
        }

        return new InvitationDto(
                inv.getId(),
                type,
                inv.getDebt() != null ? inv.getDebt().getId() : null,
                inv.getContact() != null ? inv.getContact().getId() : null,
                inv.getInvitedBy().getId(),
                inv.getInvitedBy().getDisplayName(),
                inv.getInvitedBy().getEmail(),
                inv.getInvitedUser() != null ? inv.getInvitedUser().getId() : null,
                inv.getInvitedEmail(),
                inv.getAcceptedBy() != null ? inv.getAcceptedBy().getId() : null,
                inv.getToken(),
                inv.getStatus(),
                inv.getExpiresAt(),
                inv.getCreatedAt(),
                inv.getRespondedAt(),
                contactName,
                debtDescription,
                debtAmount,
                debtCurrency,
                debtRole
        );
    }
}
