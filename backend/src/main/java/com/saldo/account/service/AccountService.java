package com.saldo.account.service;

import com.saldo.account.dto.AccountDto;
import com.saldo.account.dto.AccountReconciliationDto;
import com.saldo.account.dto.CreateAccountRequest;
import com.saldo.account.dto.UpdateAccountRequest;
import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.BadRequestException;
import com.saldo.common.exception.ResourceNotFoundException;
import com.saldo.movement.model.Movement;
import com.saldo.movement.model.MovementType;
import com.saldo.movement.repository.MovementRepository;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AccountService {

    private final AccountRepository accountRepository;
    private final MovementRepository movementRepository;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public List<AccountDto> listForCurrentUser(boolean includeArchived) {
        User user = securityUtils.getCurrentUser();
        List<Account> accounts = includeArchived
                ? accountRepository.findByUserOrderByCreatedAtAsc(user)
                : accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(user);
        return accounts.stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public AccountDto getById(UUID id) {
        User user = securityUtils.getCurrentUser();
        Account account = accountRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        return toDto(account);
    }

    @Transactional
    public AccountDto create(CreateAccountRequest req) {
        User user = securityUtils.getCurrentUser();
        BigDecimal initial = req.initialBalance() != null ? req.initialBalance() : BigDecimal.ZERO;

        Account account = Account.builder()
                .user(user)
                .name(req.name().trim())
                .type(req.type())
                .currency(req.currency().trim().toUpperCase())
                .initialBalance(initial)
                .currentBalance(initial)
                .color(req.color())
                .icon(req.icon())
                .includeInNetWorth(req.includeInNetWorth() == null || req.includeInNetWorth())
                .savings(Boolean.TRUE.equals(req.savings()))
                .archived(false)
                .deleted(false)
                .build();

        return toDto(accountRepository.save(account));
    }

    @Transactional
    public AccountDto update(UUID id, UpdateAccountRequest req) {
        User user = securityUtils.getCurrentUser();
        Account account = accountRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));

        if (req.name() != null && !req.name().isBlank()) account.setName(req.name().trim());
        if (req.type() != null) account.setType(req.type());
        if (req.currency() != null && !req.currency().isBlank()) account.setCurrency(req.currency().trim().toUpperCase());
        if (req.initialBalance() != null) {
            BigDecimal diff = req.initialBalance().subtract(account.getInitialBalance());
            account.setInitialBalance(req.initialBalance());
            account.setCurrentBalance(account.getCurrentBalance().add(diff));
        }
        if (req.color() != null) account.setColor(req.color());
        if (req.icon() != null) account.setIcon(req.icon());
        if (req.includeInNetWorth() != null) account.setIncludeInNetWorth(req.includeInNetWorth());
        if (req.savings() != null) account.setSavings(req.savings());
        if (req.archived() != null) account.setArchived(req.archived());

        return toDto(accountRepository.save(account));
    }

    @Transactional
    public void delete(UUID id) {
        User user = securityUtils.getCurrentUser();
        Account account = accountRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        if (!movementRepository.findAllActiveByAccount(user, id).isEmpty()) {
            throw new BadRequestException("La cuenta tiene movimientos. Archivala para dejar de verla sin perder la historia");
        }
        account.setDeleted(true);
        accountRepository.save(account);
    }

    @Transactional
    public AccountReconciliationDto reconcile(UUID accountId, boolean autoFix) {
        User user = securityUtils.getCurrentUser();
        Account account = accountRepository.findByIdAndUser(accountId, user)
                .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));

        List<Movement> movements = movementRepository.findAllActiveByAccount(user, accountId);

        BigDecimal net = account.getInitialBalance();
        for (Movement m : movements) {
            BigDecimal amount = m.getAmount();
            if (m.getAccount() != null && m.getAccount().getId().equals(accountId)) {
                switch (m.getType()) {
                    case INCOME -> net = net.add(amount);
                    case EXPENSE, TRANSFER -> net = net.subtract(amount);
                }
            }
            if (m.getType() == MovementType.TRANSFER
                    && m.getDestinationAccount() != null
                    && m.getDestinationAccount().getId().equals(accountId)) {
                BigDecimal rate = m.getExchangeRate();
                net = net.add(rate != null && rate.compareTo(BigDecimal.ZERO) > 0 ? amount.multiply(rate) : amount);
            }
        }

        BigDecimal stored = account.getCurrentBalance();
        BigDecimal difference = stored.subtract(net);
        boolean inSync = difference.compareTo(BigDecimal.ZERO) == 0;

        if (autoFix && !inSync) {
            account.setCurrentBalance(net);
            accountRepository.save(account);
        }

        return new AccountReconciliationDto(
                account.getId(),
                account.getName(),
                account.getCurrency(),
                stored,
                net,
                difference,
                inSync
        );
    }

    public AccountDto toDto(Account account) {
        return new AccountDto(
                account.getId(),
                account.getName(),
                account.getType(),
                account.getCurrency(),
                account.getInitialBalance(),
                account.getCurrentBalance(),
                account.getColor(),
                account.getIcon(),
                account.isIncludeInNetWorth(),
                account.isSavings(),
                account.isArchived(),
                account.getCreatedAt(),
                account.getUpdatedAt()
        );
    }
}
