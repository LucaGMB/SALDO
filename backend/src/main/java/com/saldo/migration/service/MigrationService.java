package com.saldo.migration.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.audit.service.AuditService;
import com.saldo.card.model.Card;
import com.saldo.card.repository.CardRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.contact.model.Contact;
import com.saldo.contact.repository.ContactRepository;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.migration.dto.MigrationExportDto;
import com.saldo.migration.dto.MigrationRemoteRequest;
import com.saldo.migration.dto.MigrationSummaryDto;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class MigrationService {

    private final ContactRepository contactRepository;
    private final CardRepository cardRepository;
    private final AccountRepository accountRepository;
    private final DebtRepository debtRepository;
    private final PaymentRepository paymentRepository;
    private final BalanceCalculator balanceCalculator;
    private final AuditService auditService;
    private final SecurityUtils securityUtils;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public MigrationExportDto exportData() {
        User user = securityUtils.getCurrentUser();

        List<Contact> contacts = contactRepository.findByOwnerOrderByFirstNameAsc(user);
        List<Card> cards = cardRepository.findByUserOrderByNameAsc(user);
        List<Account> accounts = accountRepository.findByUserOrderByCreatedAtAsc(user);
        List<Debt> debts = debtRepository.findAllForUser(user);
        List<Payment> payments = debts.isEmpty() ? List.of() : paymentRepository.findByDebtIn(debts);

        List<MigrationExportDto.ExportContactDto> contactDtos = contacts.stream().map(c ->
                new MigrationExportDto.ExportContactDto(
                        c.getId(), c.getFirstName(), c.getLastName(),
                        c.getNickname(), c.getEmail(), c.getPhone(), c.getNotes()
                )
        ).toList();

        List<MigrationExportDto.ExportCardDto> cardDtos = cards.stream().map(c ->
                new MigrationExportDto.ExportCardDto(
                        c.getId(), c.getName(), c.getLastFourDigits(), c.getLimitAmount(),
                        c.getCurrency(), c.getClosingDay(), c.getDueDay(), c.getColor()
                )
        ).toList();

        List<MigrationExportDto.ExportAccountDto> accountDtos = accounts.stream().map(a ->
                new MigrationExportDto.ExportAccountDto(
                        a.getId(), a.getName(), a.getType().name(), a.getCurrency(),
                        a.getInitialBalance(), a.getCurrentBalance(), a.getColor(), a.getIcon(),
                        a.isIncludeInNetWorth()
                )
        ).toList();

        List<MigrationExportDto.ExportDebtDto> debtDtos = debts.stream().map(d -> {
            boolean isCreditor = user.getId().equals(d.getCreditorUser() != null ? d.getCreditorUser().getId() : null);
            boolean isDebtor = user.getId().equals(d.getDebtorUser() != null ? d.getDebtorUser().getId() : null);
            return new MigrationExportDto.ExportDebtDto(
                    d.getId(),
                    d.getDescription(),
                    d.getOriginalAmount(),
                    d.getOriginalCurrency(),
                    d.getSettlementCurrency(),
                    d.getEstimatedExchangeRate(),
                    d.getManualExchangeRate(),
                    d.getClosingDate(),
                    d.getDueDate(),
                    d.getStatus().name(),
                    d.getInstallmentCount(),
                    d.getInstallmentNumber(),
                    d.getParentDebt() != null ? d.getParentDebt().getId() : null,
                    d.getCard() != null ? d.getCard().getId() : null,
                    d.getCreditorContact() != null ? d.getCreditorContact().getId() : null,
                    d.getDebtorContact() != null ? d.getDebtorContact().getId() : null,
                    isCreditor,
                    isDebtor
            );
        }).toList();

        List<MigrationExportDto.ExportPaymentDto> paymentDtos = payments.stream().map(p ->
                new MigrationExportDto.ExportPaymentDto(
                        p.getId(),
                        p.getDebt().getId(),
                        p.getAmount(),
                        p.getCurrency(),
                        p.getExchangeRate(),
                        p.getPaidAt(),
                        p.getDescription(),
                        p.getAccount() != null ? p.getAccount().getId() : null
                )
        ).toList();

        return new MigrationExportDto(
                "2.0",
                OffsetDateTime.now(),
                user.getEmail(),
                contactDtos,
                cardDtos,
                accountDtos,
                debtDtos,
                paymentDtos
        );
    }

    @Transactional
    public MigrationSummaryDto importData(MigrationExportDto dto) {
        User user = securityUtils.getCurrentUser();

        Map<UUID, Contact> contactMap = new HashMap<>();
        Map<Long, Card> cardMap = new HashMap<>();
        Map<UUID, Account> accountMap = new HashMap<>();
        Map<UUID, Debt> debtMap = new HashMap<>();

        int contactsImported = 0;
        int cardsImported = 0;
        int accountsImported = 0;
        int debtsImported = 0;
        int paymentsImported = 0;

        // 1. Contacts
        if (dto.contacts() != null) {
            List<Contact> existingContacts = contactRepository.findByOwnerOrderByFirstNameAsc(user);
            for (MigrationExportDto.ExportContactDto c : dto.contacts()) {
                Contact match = existingContacts.stream()
                        .filter(e -> (c.email() != null && c.email().equalsIgnoreCase(e.getEmail()))
                                || (c.firstName().equalsIgnoreCase(e.getFirstName())
                                    && Objects.equals(c.lastName(), e.getLastName())))
                        .findFirst().orElse(null);

                if (match != null) {
                    contactMap.put(c.id(), match);
                } else {
                    Contact newContact = Contact.builder()
                            .owner(user)
                            .firstName(c.firstName())
                            .lastName(c.lastName())
                            .nickname(c.nickname())
                            .email(c.email())
                            .phone(c.phone())
                            .notes(c.notes())
                            .autoAcceptDebts(false)
                            .build();
                    Contact saved = contactRepository.save(newContact);
                    existingContacts.add(saved);
                    contactMap.put(c.id(), saved);
                    contactsImported++;
                }
            }
        }

        // 2. Cards
        if (dto.cards() != null) {
            List<Card> existingCards = cardRepository.findByUserOrderByNameAsc(user);
            for (MigrationExportDto.ExportCardDto cardDto : dto.cards()) {
                Card match = existingCards.stream()
                        .filter(e -> e.getName().equalsIgnoreCase(cardDto.name()))
                        .findFirst().orElse(null);

                if (match != null) {
                    cardMap.put(cardDto.id(), match);
                } else {
                    Card newCard = Card.builder()
                            .user(user)
                            .name(cardDto.name())
                            .lastFourDigits(cardDto.lastFourDigits())
                            .limitAmount(cardDto.limitAmount())
                            .currency(cardDto.currency() != null ? cardDto.currency() : "ARS")
                            .closingDay(cardDto.closingDay())
                            .dueDay(cardDto.dueDay())
                            .color(cardDto.color())
                            .build();
                    Card saved = cardRepository.save(newCard);
                    existingCards.add(saved);
                    cardMap.put(cardDto.id(), saved);
                    cardsImported++;
                }
            }
        }

        // 3. Debts (Sort parents first, children next)
        if (dto.debts() != null) {
            List<MigrationExportDto.ExportDebtDto> sortedDebts = new ArrayList<>(dto.debts());
            sortedDebts.sort(Comparator.comparingInt(d -> d.parentDebtId() == null ? 0 : 1));

            for (MigrationExportDto.ExportDebtDto d : sortedDebts) {
                User creditorUser = null;
                Contact creditorContact = null;
                User debtorUser = null;
                Contact debtorContact = null;

                if (d.isUserCreditor()) {
                    creditorUser = user;
                    if (d.debtorContactId() != null) debtorContact = contactMap.get(d.debtorContactId());
                } else if (d.isUserDebtor()) {
                    debtorUser = user;
                    if (d.creditorContactId() != null) creditorContact = contactMap.get(d.creditorContactId());
                } else {
                    // Fallback to default user as creditor
                    creditorUser = user;
                    if (d.debtorContactId() != null) debtorContact = contactMap.get(d.debtorContactId());
                }

                Card card = d.cardId() != null ? cardMap.get(d.cardId()) : null;
                Debt parentDebt = d.parentDebtId() != null ? debtMap.get(d.parentDebtId()) : null;

                DebtStatus status;
                try {
                    status = DebtStatus.valueOf(d.status());
                } catch (Exception ex) {
                    status = DebtStatus.ACTIVA;
                }

                Debt newDebt = Debt.builder()
                        .creator(user)
                        .creditorUser(creditorUser)
                        .creditorContact(creditorContact)
                        .debtorUser(debtorUser)
                        .debtorContact(debtorContact)
                        .description(d.description())
                        .originalAmount(d.originalAmount())
                        .originalCurrency(d.originalCurrency())
                        .settlementCurrency(d.settlementCurrency())
                        .estimatedExchangeRate(d.estimatedExchangeRate())
                        .manualExchangeRate(d.manualExchangeRate())
                        .closingDate(d.closingDate())
                        .dueDate(d.dueDate())
                        .status(status)
                        .installmentCount(d.installmentCount())
                        .installmentNumber(d.installmentNumber())
                        .parentDebt(parentDebt)
                        .card(card)
                        .archived(false)
                        .deleted(false)
                        .build();

                Debt saved = debtRepository.save(newDebt);
                debtMap.put(d.id(), saved);
                debtsImported++;
            }
        }

        // 4. Payments
        if (dto.payments() != null) {
            for (MigrationExportDto.ExportPaymentDto p : dto.payments()) {
                Debt targetDebt = debtMap.get(p.debtId());
                if (targetDebt != null) {
                    Payment payment = Payment.builder()
                            .debt(targetDebt)
                            .amount(p.amount())
                            .currency(p.currency())
                            .exchangeRate(p.exchangeRate())
                            .paidAt(p.paidAt() != null ? p.paidAt() : LocalDate.now())
                            .description(p.description())
                            .recordedBy(user)
                            .build();

                    paymentRepository.save(payment);
                    paymentsImported++;
                }
            }

            // Recalculate debt statuses after payments
            for (Debt debt : debtMap.values()) {
                List<Payment> pList = paymentRepository.findByDebtOrderByPaidAtAsc(debt);
                if (!pList.isEmpty()) {
                    BigDecimal bal = balanceCalculator.calculate(debt, pList);
                    if (bal.compareTo(BigDecimal.ZERO) <= 0) {
                        debt.setStatus(DebtStatus.PAGADA);
                        debtRepository.save(debt);
                    } else if (bal.compareTo(debt.getOriginalAmount()) < 0) {
                        debt.setStatus(DebtStatus.PARCIALMENTE_PAGADA);
                        debtRepository.save(debt);
                    }
                }
            }
        }

        auditService.log(user, "MIGRATION", user.getId(), "import", null, "SUCCESS", "IMPORT");

        return new MigrationSummaryDto(
                contactsImported,
                cardsImported,
                accountsImported,
                debtsImported,
                paymentsImported,
                String.format("Migración finalizada con éxito: %d contactos, %d tarjetas, %d deudas y %d pagos importados.",
                        contactsImported, cardsImported, debtsImported, paymentsImported)
        );
    }

    public MigrationSummaryDto importRemote(MigrationRemoteRequest req) {
        String base = req.remoteUrl().trim().replaceAll("/+$", "");
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();

        String token = req.token();
        if ((token == null || token.isBlank()) && req.email() != null && req.password() != null) {
            try {
                String loginBody = objectMapper.writeValueAsString(Map.of(
                        "email", req.email(),
                        "password", req.password()
                ));
                HttpRequest loginReq = HttpRequest.newBuilder()
                        .uri(URI.create(base + "/api/v1/auth/login"))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(loginBody))
                        .timeout(Duration.ofSeconds(10))
                        .build();

                HttpResponse<String> loginRes = client.send(loginReq, HttpResponse.BodyHandlers.ofString());
                if (loginRes.statusCode() >= 400) {
                    throw new BadRequestException("Error al iniciar sesión en el servidor remoto: " + loginRes.statusCode());
                }

                JsonNode root = objectMapper.readTree(loginRes.body());
                if (root.has("accessToken")) {
                    token = root.get("accessToken").asText();
                } else if (root.has("token")) {
                    token = root.get("token").asText();
                }
            } catch (Exception ex) {
                throw new BadRequestException("No se pudo autenticar con el servidor remoto: " + ex.getMessage());
            }
        }

        if (token == null || token.isBlank()) {
            throw new BadRequestException("Se requiere un token JWT o credenciales válidas para conectar al servidor remoto");
        }

        try {
            // Fetch contacts
            HttpRequest contactsReq = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/api/v1/contacts"))
                    .header("Authorization", "Bearer " + token)
                    .GET()
                    .timeout(Duration.ofSeconds(15))
                    .build();
            HttpResponse<String> contactsRes = client.send(contactsReq, HttpResponse.BodyHandlers.ofString());
            List<MigrationExportDto.ExportContactDto> contacts = new ArrayList<>();
            if (contactsRes.statusCode() == 200) {
                contacts = objectMapper.readValue(contactsRes.body(), new TypeReference<List<MigrationExportDto.ExportContactDto>>() {});
            }

            // Fetch cards
            HttpRequest cardsReq = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/api/v1/cards"))
                    .header("Authorization", "Bearer " + token)
                    .GET()
                    .timeout(Duration.ofSeconds(15))
                    .build();
            HttpResponse<String> cardsRes = client.send(cardsReq, HttpResponse.BodyHandlers.ofString());
            List<MigrationExportDto.ExportCardDto> cards = new ArrayList<>();
            if (cardsRes.statusCode() == 200) {
                cards = objectMapper.readValue(cardsRes.body(), new TypeReference<List<MigrationExportDto.ExportCardDto>>() {});
            }

            // Fetch debts
            HttpRequest debtsReq = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/api/v1/debts?size=1000&showArchived=true"))
                    .header("Authorization", "Bearer " + token)
                    .GET()
                    .timeout(Duration.ofSeconds(20))
                    .build();
            HttpResponse<String> debtsRes = client.send(debtsReq, HttpResponse.BodyHandlers.ofString());

            List<MigrationExportDto.ExportDebtDto> debts = new ArrayList<>();
            List<MigrationExportDto.ExportPaymentDto> payments = new ArrayList<>();

            if (debtsRes.statusCode() == 200) {
                JsonNode debtsJson = objectMapper.readTree(debtsRes.body());
                JsonNode items = debtsJson.has("content") ? debtsJson.get("content") : debtsJson;
                if (items.isArray()) {
                    for (JsonNode item : items) {
                        UUID debtId = UUID.fromString(item.get("id").asText());
                        String desc = item.has("description") ? item.get("description").asText(null) : null;
                        BigDecimal origAmount = new BigDecimal(item.get("originalAmount").asText());
                        String origCurr = item.get("originalCurrency").asText();
                        String stlCurr = item.hasNonNull("settlementCurrency") ? item.get("settlementCurrency").asText() : null;
                        LocalDate dueDate = item.hasNonNull("dueDate") ? LocalDate.parse(item.get("dueDate").asText()) : null;
                        LocalDate closingDate = item.hasNonNull("closingDate") ? LocalDate.parse(item.get("closingDate").asText()) : null;
                        String status = item.get("status").asText();
                        Integer instCount = item.hasNonNull("installmentCount") ? item.get("installmentCount").asInt() : null;
                        Integer instNum = item.hasNonNull("installmentNumber") ? item.get("installmentNumber").asInt() : null;
                        UUID parentId = item.hasNonNull("parentDebtId") ? UUID.fromString(item.get("parentDebtId").asText()) : null;
                        Long cardId = item.hasNonNull("cardId") ? item.get("cardId").asLong() : null;
                        UUID credContactId = item.hasNonNull("creditorContactId") ? UUID.fromString(item.get("creditorContactId").asText()) : null;
                        UUID debContactId = item.hasNonNull("debtorContactId") ? UUID.fromString(item.get("debtorContactId").asText()) : null;

                        debts.add(new MigrationExportDto.ExportDebtDto(
                                debtId, desc, origAmount, origCurr, stlCurr, null, null,
                                closingDate, dueDate, status, instCount, instNum, parentId, cardId,
                                credContactId, debContactId, credContactId == null, debContactId == null
                        ));

                        // Fetch payments for this debt
                        try {
                            HttpRequest payReq = HttpRequest.newBuilder()
                                    .uri(URI.create(base + "/api/v1/debts/" + debtId + "/payments"))
                                    .header("Authorization", "Bearer " + token)
                                    .GET()
                                    .timeout(Duration.ofSeconds(10))
                                    .build();
                            HttpResponse<String> payRes = client.send(payReq, HttpResponse.BodyHandlers.ofString());
                            if (payRes.statusCode() == 200) {
                                JsonNode pNode = objectMapper.readTree(payRes.body());
                                JsonNode pList = pNode.has("content") ? pNode.get("content") : pNode;
                                if (pList.isArray()) {
                                    for (JsonNode p : pList) {
                                        payments.add(new MigrationExportDto.ExportPaymentDto(
                                                UUID.fromString(p.get("id").asText()),
                                                debtId,
                                                new BigDecimal(p.get("amount").asText()),
                                                p.get("currency").asText(),
                                                p.hasNonNull("exchangeRate") ? new BigDecimal(p.get("exchangeRate").asText()) : null,
                                                p.hasNonNull("paidAt") ? LocalDate.parse(p.get("paidAt").asText()) : LocalDate.now(),
                                                p.hasNonNull("description") ? p.get("description").asText() : null,
                                                null
                                        ));
                                    }
                                }
                            }
                        } catch (Exception ex) {
                            log.warn("Could not fetch payments for remote debt {}: {}", debtId, ex.getMessage());
                        }
                    }
                }
            }

            MigrationExportDto reconstructed = new MigrationExportDto(
                    "2.0",
                    OffsetDateTime.now(),
                    req.email(),
                    contacts,
                    cards,
                    List.of(),
                    debts,
                    payments
            );

            return importData(reconstructed);

        } catch (IOException | InterruptedException ex) {
            log.error("Failed to migrate from remote instance", ex);
            throw new BadRequestException("Fallo en la comunicación con el servidor remoto: " + ex.getMessage());
        }
    }
}
