package com.saldo.dashboard.service;

import com.saldo.account.model.Account;
import com.saldo.account.repository.AccountRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.dashboard.dto.DashboardSummaryDto;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import com.saldo.investment.model.PortfolioHolding;
import com.saldo.investment.repository.PortfolioHoldingRepository;
import com.saldo.invitation.model.InvitationStatus;
import com.saldo.invitation.repository.InvitationRepository;
import com.saldo.market.model.MarketQuote;
import com.saldo.market.repository.MarketQuoteRepository;
import com.saldo.payment.model.Payment;
import com.saldo.payment.repository.PaymentRepository;
import com.saldo.payment.service.BalanceCalculator;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final BigDecimal DEFAULT_MEP_RATE = new BigDecimal("1390");
    private static final String USD_MEP = "USD_MEP";

    private final AccountRepository accountRepository;
    private final PortfolioHoldingRepository portfolioHoldingRepository;
    private final DebtRepository debtRepository;
    private final InvitationRepository invitationRepository;
    private final MarketQuoteRepository marketQuoteRepository;
    private final PaymentRepository paymentRepository;
    private final BalanceCalculator balanceCalculator;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public DashboardSummaryDto getSummary() {
        User user = securityUtils.getCurrentUser();
        BigDecimal mepRate = getMepRate();

        BigDecimal accountsTotalUsd = accountRepository.findByUserAndArchivedFalseOrderByCreatedAtAsc(user).stream()
                .filter(Account::isIncludeInNetWorth)
                .filter(account -> !account.isArchived())
                .map(account -> toUsd(account.getCurrentBalance(), account.getCurrency(), mepRate))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal investmentsTotalUsd = portfolioHoldingRepository.findByUserOrderByCreatedAtDesc(user).stream()
                .map(holding -> toUsd(holding.getQuantity().multiply(holding.getCurrentPrice()), holding.getCurrency(), mepRate))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal owedToMeUsd = BigDecimal.ZERO;
        BigDecimal iOweUsd = BigDecimal.ZERO;
        List<Debt> debts = debtRepository.findOutstanding(user);
        Map<UUID, List<Payment>> payments = paymentRepository.findByDebtIn(debts).stream()
                .collect(Collectors.groupingBy(p -> p.getDebt().getId()));
        for (Debt debt : debts) {
            BigDecimal pending = balanceCalculator.calculate(debt, payments.getOrDefault(debt.getId(), List.of()));
            BigDecimal amountUsd = toUsd(pending, debt.getOriginalCurrency(), mepRate);
            if (user.getId().equals(debt.getCreditorUser() != null ? debt.getCreditorUser().getId() : null)) {
                owedToMeUsd = owedToMeUsd.add(amountUsd);
            }
            if (user.getId().equals(debt.getDebtorUser() != null ? debt.getDebtorUser().getId() : null)) {
                iOweUsd = iOweUsd.add(amountUsd);
            }
        }

        BigDecimal totalNetWorthUsd = accountsTotalUsd.add(investmentsTotalUsd)
                .add(owedToMeUsd).subtract(iOweUsd);
        long pendingInvitationsCount = invitationRepository.countByStatusAndInvitedEmailOrInvitedUser(
                InvitationStatus.PENDIENTE, user.getEmail(), user.getId());
        long overdueDebtsCount = debtRepository.findAllForUserByStatus(user, DebtStatus.VENCIDA).size();

        return new DashboardSummaryDto(
                money(totalNetWorthUsd),
                money(totalNetWorthUsd.multiply(mepRate)),
                money(accountsTotalUsd),
                money(investmentsTotalUsd),
                money(owedToMeUsd),
                money(iOweUsd),
                mepRate,
                pendingInvitationsCount,
                overdueDebtsCount
        );
    }

    private BigDecimal getMepRate() {
        return marketQuoteRepository.findBySymbol(USD_MEP)
                .map(MarketQuote::getPrice)
                .filter(price -> price != null && price.compareTo(BigDecimal.ZERO) > 0)
                .orElse(DEFAULT_MEP_RATE);
    }

    private BigDecimal toUsd(BigDecimal amount, String currency, BigDecimal mepRate) {
        if ("USD".equalsIgnoreCase(currency) || "USDT".equalsIgnoreCase(currency)) {
            return amount;
        }
        return amount.divide(mepRate, 8, RoundingMode.HALF_UP);
    }

    private BigDecimal money(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP);
    }
}
