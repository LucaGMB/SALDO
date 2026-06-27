package com.saldo.debt.service;

import com.saldo.audit.service.AuditService;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.debt.repository.DebtRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DebtStatusScheduler {

    private final DebtRepository debtRepository;
    private final AuditService auditService;

    @Scheduled(cron = "0 0 1 * * *")
    @Transactional
    public void markOverdueDebts() {
        LocalDate today = LocalDate.now();
        List<Debt> active = debtRepository.findOverdueByStatus(DebtStatus.ACTIVA, today);
        List<Debt> partial = debtRepository.findOverdueByStatus(DebtStatus.PARCIALMENTE_PAGADA, today);

        int count = 0;
        for (Debt debt : active) {
            auditService.log(debt.getCreator().getId(), "DEBT", debt.getId(),
                    "status", DebtStatus.ACTIVA.name(), DebtStatus.VENCIDA.name(), "STATUS_CHANGE");
            debt.setStatus(DebtStatus.VENCIDA);
            count++;
        }
        for (Debt debt : partial) {
            auditService.log(debt.getCreator().getId(), "DEBT", debt.getId(),
                    "status", DebtStatus.PARCIALMENTE_PAGADA.name(), DebtStatus.VENCIDA.name(), "STATUS_CHANGE");
            debt.setStatus(DebtStatus.VENCIDA);
            count++;
        }

        if (count > 0) {
            debtRepository.saveAll(active);
            debtRepository.saveAll(partial);
            log.info("Marked {} overdue debts as VENCIDA", count);
        }
    }

    @Scheduled(cron = "0 5 1 * * *")
    @Transactional
    public void activateFutureInstallments() {
        LocalDate today = LocalDate.now();
        List<Debt> toActivate = debtRepository.findInstallmentsToActivate(today);

        for (Debt debt : toActivate) {
            auditService.log(debt.getCreator().getId(), "DEBT", debt.getId(),
                    "status", DebtStatus.FUTURA.name(), DebtStatus.ACTIVA.name(), "STATUS_CHANGE");
            debt.setStatus(DebtStatus.ACTIVA);
        }

        if (!toActivate.isEmpty()) {
            debtRepository.saveAll(toActivate);
            log.info("Activated {} installments from FUTURA to ACTIVA", toActivate.size());
        }
    }
}
