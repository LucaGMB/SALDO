package com.saldo.contact.service;

import com.saldo.audit.service.AuditService;
import com.saldo.common.DebtUtils;
import com.saldo.common.TokenUtils;
import com.saldo.common.SecurityUtils;
import com.saldo.common.dto.PageResponse;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.contact.dto.ContactDto;
import com.saldo.contact.dto.CreateContactRequest;
import com.saldo.contact.dto.InviteContactResult;
import com.saldo.contact.dto.UpdateContactRequest;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.dto.ContactBalanceDto;
import com.saldo.debt.dto.ContactDebtItemDto;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.invitation.model.Invitation;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ContactService {

    private final ContactRepository contactRepository;
    private final UserRepository userRepository;
    private final DebtRepository debtRepository;
    private final InvitationRepository invitationRepository;
    private final PaymentRepository paymentRepository;
    private final BalanceCalculator balanceCalculator;
    private final AuditService auditService;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public List<ContactDto> listOwn() {
        User currentUser = securityUtils.getCurrentUser();
        return contactRepository.findByOwnerOrderByFirstNameAsc(currentUser)
                .stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<ContactDto> listOwnPaged(Pageable pageable) {
        User currentUser = securityUtils.getCurrentUser();
        return PageResponse.from(
                contactRepository.findByOwner(currentUser, pageable).map(this::toDto)
        );
    }

    @Transactional(readOnly = true)
    public ContactDto getOwn(UUID id) {
        User currentUser = securityUtils.getCurrentUser();
        Contact contact = contactRepository.findByIdAndOwner(id, currentUser)
                .orElseThrow(() -> new ResourceNotFoundException("Contacto no encontrado"));
        return toDto(contact);
    }

    @Transactional(readOnly = true)
    public List<ContactDebtItemDto> getDebtsForContact(UUID contactId) {
        User currentUser = securityUtils.getCurrentUser();
        Contact contact = contactRepository.findByIdAndOwner(contactId, currentUser)
                .orElseThrow(() -> new ResourceNotFoundException("Contacto no encontrado"));

        List<Debt> debts = new ArrayList<>(debtRepository.findActiveDebtsForContact(contact));

        if (contact.getLinkedUser() != null) {
            List<Debt> linkedUserDebts = debtRepository.findActiveDebtsForLinkedUser(contact.getLinkedUser());
            Set<UUID> seen = debts.stream().map(Debt::getId).collect(Collectors.toSet());
            for (Debt d : linkedUserDebts) {
                if (!seen.contains(d.getId())) debts.add(d);
            }
        }

        debts.sort(Comparator.comparing(
                (Debt d) -> d.getStatus() == DebtStatus.VENCIDA ? 0 : d.getStatus() == DebtStatus.ACTIVA ? 1 : d.getStatus() == DebtStatus.PARCIALMENTE_PAGADA ? 2 : 3
        ).thenComparing(d -> d.getDueDate() != null ? d.getDueDate() : java.time.LocalDate.MAX));

        return debts.stream().map(this::toContactDebtItemDto).toList();
    }

    private ContactDebtItemDto toContactDebtItemDto(Debt debt) {
        var payments = paymentRepository.findByDebtOrderByPaidAtAsc(debt);
        var remaining = balanceCalculator.calculate(debt, payments);
        return new ContactDebtItemDto(
                debt.getId(),
                debt.getDescription(),
                debt.getOriginalAmount(),
                debt.getOriginalCurrency(),
                debt.getSettlementCurrency(),
                debt.getEstimatedExchangeRate(),
                debt.getManualExchangeRate(),
                debt.getStatus(),
                debt.getDueDate(),
                debt.getClosingDate(),
                debt.getCreditorUser() != null ? debt.getCreditorUser().getId() : null,
                debt.getCreditorContact() != null ? debt.getCreditorContact().getId() : null,
                debt.getDebtorUser() != null ? debt.getDebtorUser().getId() : null,
                debt.getDebtorContact() != null ? debt.getDebtorContact().getId() : null,
                remaining,
                debt.getInstallmentCount(),
                debt.isArchived(),
                debt.getCreatedAt(),
                debt.getUpdatedAt(),
                DebtUtils.resolveParticipantName(debt.getCreditorUser(), debt.getCreditorContact()),
                DebtUtils.resolveParticipantName(debt.getDebtorUser(), debt.getDebtorContact()),
                debt.getCard() != null ? debt.getCard().getId() : null,
                debt.getCard() != null ? debt.getCard().getName() : null
        );
    }

    @Transactional
    public ContactDto create(CreateContactRequest request) {
        User currentUser = securityUtils.getCurrentUser();

        Contact.ContactBuilder builder = Contact.builder()
                .owner(currentUser)
                .firstName(request.firstName())
                .lastName(request.lastName())
                .nickname(request.nickname())
                .email(request.email())
                .phone(request.phone())
                .notes(request.notes())
                .autoAcceptDebts(Boolean.TRUE.equals(request.autoAcceptDebts()));

        if (request.linkedUserId() != null) {
            User linked = userRepository.findById(request.linkedUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario vinculado no encontrado"));
            builder.linkedUser(linked);
        }

        Contact saved = contactRepository.save(builder.build());
        auditService.log(currentUser, "CONTACT", saved.getId(), "status", null, "CREATED", "CREATE");
        return toDto(saved);
    }

    @Transactional
    public ContactDto update(UUID id, UpdateContactRequest request) {
        User currentUser = securityUtils.getCurrentUser();
        Contact contact = contactRepository.findByIdAndOwner(id, currentUser)
                .orElseThrow(() -> new ResourceNotFoundException("Contacto no encontrado"));

        if (request.firstName() != null) contact.setFirstName(request.firstName());
        if (request.lastName() != null) contact.setLastName(request.lastName());
        if (request.nickname() != null) contact.setNickname(request.nickname());
        if (request.email() != null) contact.setEmail(request.email());
        if (request.phone() != null) contact.setPhone(request.phone());
        if (request.notes() != null) contact.setNotes(request.notes());
        if (request.autoAcceptDebts() != null) contact.setAutoAcceptDebts(request.autoAcceptDebts());

        if (request.linkedUserId() != null) {
            User linked = userRepository.findById(request.linkedUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("Usuario vinculado no encontrado"));
            contact.setLinkedUser(linked);
        }

        Contact saved = contactRepository.save(contact);
        auditService.log(currentUser, "CONTACT", saved.getId(), "update", null, "UPDATED", "UPDATE");
        return toDto(saved);
    }

    @Transactional
    public void delete(UUID id) {
        User currentUser = securityUtils.getCurrentUser();
        Contact contact = contactRepository.findByIdAndOwner(id, currentUser)
                .orElseThrow(() -> new ResourceNotFoundException("Contacto no encontrado"));

        List<Debt> activeDebts = debtRepository.findActiveForContact(contact);
        if (!activeDebts.isEmpty()) {
            throw new BadRequestException(
                "No se puede eliminar el contacto porque tiene " + activeDebts.size() + " deuda(s) activa(s)"
            );
        }

        debtRepository.clearCreditorContact(contact);
        debtRepository.clearDebtorContact(contact);
        invitationRepository.deleteByContact(contact);

        if (contact.getLinkedUser() != null) {
            contactRepository.findByOwnerAndLinkedUser(contact.getLinkedUser(), currentUser)
                    .ifPresent(mirror -> {
                        mirror.setLinkedUser(null);
                        contactRepository.save(mirror);
                        auditService.log(contact.getLinkedUser(), "CONTACT", mirror.getId(),
                                "linkedUser", currentUser.getId().toString(), null, "UNLINK");
                    });
        }

        auditService.log(currentUser, "CONTACT", contact.getId(), "status", null, "DELETED", "DELETE");
        contactRepository.delete(contact);
    }

    @Transactional
    public InviteContactResult inviteContact(UUID id) {
        User currentUser = securityUtils.getCurrentUser();
        Contact contact = contactRepository.findByIdAndOwner(id, currentUser)
                .orElseThrow(() -> new ResourceNotFoundException("Contacto no encontrado"));

        if (contact.getLinkedUser() != null) {
            return new InviteContactResult("alreadyLinked", toDto(contact), null);
        }

        if (contact.getEmail() == null) {
            return new InviteContactResult("noEmail", toDto(contact), null);
        }

        String normalizedEmail = contact.getEmail().toLowerCase();
        var maybeUser = userRepository.findByEmail(normalizedEmail);
        if (maybeUser.isEmpty()) {
            return new InviteContactResult("noMatch", toDto(contact), null);
        }

        User targetUser = maybeUser.get();
        if (targetUser.getId().equals(currentUser.getId())) {
            throw new BadRequestException("No puedes vincularte a ti mismo como contacto");
        }

        if (invitationRepository.existsByContactAndInvitedUserAndStatus(contact, targetUser, InvitationStatus.PENDIENTE)) {
            return new InviteContactResult("invitationPending", toDto(contact), null);
        }

        String token = TokenUtils.generateSecureToken();
        invitationRepository.save(Invitation.builder()
                .contact(contact)
                .invitedBy(currentUser)
                .invitedUser(targetUser)
                .invitedEmail(normalizedEmail)
                .token(token)
                .status(InvitationStatus.PENDIENTE)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(30))
                .build());

        auditService.log(currentUser, "CONTACT", contact.getId(),
                "invitation", null, targetUser.getId().toString(), "INVITE");
        return new InviteContactResult("invitationSent", toDto(contact), null);
    }

    private void accumulateContactBalance(Debt d, Contact contact,
                                           Map<String, BigDecimal> activeOwedToMe,
                                           Map<String, BigDecimal> activeIOwe,
                                           Map<String, BigDecimal> futureOwedToMe,
                                           Map<String, BigDecimal> futureIOwe) {
        String currency = d.getOriginalCurrency();
        BigDecimal amount = balanceCalculator.calculate(d, paymentRepository.findByDebtOrderByPaidAtAsc(d));
        boolean isFuture = d.getStatus() == DebtStatus.FUTURA;
        boolean contactIsCreditor = contact.equals(d.getCreditorContact());
        boolean contactIsDebtor = contact.equals(d.getDebtorContact());

        if (contactIsCreditor) {
            if (isFuture) futureIOwe.merge(currency, amount, BigDecimal::add);
            else activeIOwe.merge(currency, amount, BigDecimal::add);
        } else if (contactIsDebtor) {
            if (isFuture) futureOwedToMe.merge(currency, amount, BigDecimal::add);
            else activeOwedToMe.merge(currency, amount, BigDecimal::add);
        }
    }

    @Transactional(readOnly = true)
    public List<ContactBalanceDto> getContactBalances() {
        User currentUser = securityUtils.getCurrentUser();
        List<Contact> contacts = contactRepository.findByOwnerOrderByFirstNameAsc(currentUser);
        List<ContactBalanceDto> result = new ArrayList<>();

        for (Contact contact : contacts) {
            List<Debt> debts = debtRepository.findActiveAndFutureForContact(contact);
            if (debts.isEmpty()) continue;

            Map<String, BigDecimal> activeOwedToMe = new LinkedHashMap<>();
            Map<String, BigDecimal> activeIOwe = new LinkedHashMap<>();
            Map<String, BigDecimal> futureOwedToMe = new LinkedHashMap<>();
            Map<String, BigDecimal> futureIOwe = new LinkedHashMap<>();

            for (Debt d : debts) {
                if (d.getInstallmentCount() != null && d.getInstallmentCount() > 0 && d.getCard() == null) {
                    List<Debt> children = debtRepository.findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(d);
                    for (Debt child : children) {
                        if (child.getStatus() == DebtStatus.PAGADA || child.getStatus() == DebtStatus.ARCHIVADA) continue;
                        accumulateContactBalance(child, contact, activeOwedToMe, activeIOwe, futureOwedToMe, futureIOwe);
                    }
                } else {
                    accumulateContactBalance(d, contact, activeOwedToMe, activeIOwe, futureOwedToMe, futureIOwe);
                }
            }

            String contactName = contact.getFirstName()
                    + (contact.getLastName() != null ? " " + contact.getLastName() : "");

            Set<String> currencies = new LinkedHashSet<>();
            currencies.addAll(activeOwedToMe.keySet());
            currencies.addAll(activeIOwe.keySet());
            currencies.addAll(futureOwedToMe.keySet());
            currencies.addAll(futureIOwe.keySet());

            for (String currency : currencies) {
                result.add(new ContactBalanceDto(
                        contact.getId(),
                        contactName,
                        currency,
                        activeOwedToMe.getOrDefault(currency, BigDecimal.ZERO),
                        activeIOwe.getOrDefault(currency, BigDecimal.ZERO),
                        futureOwedToMe.getOrDefault(currency, BigDecimal.ZERO),
                        futureIOwe.getOrDefault(currency, BigDecimal.ZERO)
                ));
            }
        }

        return result;
    }

    public ContactDto toDto(Contact contact) {
        return new ContactDto(
                contact.getId(),
                contact.getFirstName(),
                contact.getLastName(),
                contact.getNickname(),
                contact.getEmail(),
                contact.getPhone(),
                contact.getNotes(),
                contact.getLinkedUser() != null ? contact.getLinkedUser().getId() : null,
                contact.isAutoAcceptDebts(),
                contact.getCreatedAt(),
                contact.getUpdatedAt()
        );
    }
}
