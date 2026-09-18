package com.saldo.account.service;

import com.saldo.account.dto.AccountDto;
import com.saldo.account.dto.CreateAccountRequest;
import com.saldo.account.dto.UpdateAccountRequest;
import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.common.exception.ResourceNotFoundException;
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
        if (req.archived() != null) account.setArchived(req.archived());

        return toDto(accountRepository.save(account));
    }

    @Transactional
    public void delete(UUID id) {
        User user = securityUtils.getCurrentUser();
        Account account = accountRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Cuenta no encontrada"));
        account.setDeleted(true);
        accountRepository.save(account);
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
                account.isArchived(),
                account.getCreatedAt(),
                account.getUpdatedAt()
        );
    }
}
