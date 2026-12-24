package com.saldo.debt.repository;

import com.saldo.contact.model.Contact;
import com.saldo.debt.model.Debt;
import com.saldo.debt.model.DebtStatus;
import com.saldo.user.model.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DebtRepository extends JpaRepository<Debt, UUID> {

    @Query("""
            SELECT DISTINCT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND (d.creditorUser = :user OR d.debtorUser = :user OR d.creator = :user)
            ORDER BY d.createdAt DESC
            """)
    List<Debt> findAllForUser(@Param("user") User user);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND (d.creditorUser = :user OR d.debtorUser = :user OR d.creator = :user)
            """)
    Page<Debt> findPageForUser(@Param("user") User user, Pageable pageable);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.status = :status
              AND (d.creditorUser = :user OR d.debtorUser = :user OR d.creator = :user)
            ORDER BY d.createdAt DESC
            """)
    List<Debt> findAllForUserByStatus(@Param("user") User user, @Param("status") DebtStatus status);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.parentDebt IS NULL
              AND (:status IS NULL OR d.status = :status)
              AND (:showArchived = true OR d.archived = false)
              AND (d.creditorUser = :user OR d.debtorUser = :user OR d.creator = :user)
            """)
    Page<Debt> findPageForUserFiltered(@Param("user") User user,
                                        @Param("status") DebtStatus status,
                                        @Param("showArchived") boolean showArchived,
                                        Pageable pageable);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.status = :status
              AND d.dueDate <= :today
              AND d.parentDebt IS NULL
            """)
    List<Debt> findOverdueByStatus(@Param("status") DebtStatus status,
                                    @Param("today") LocalDate today);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.status = 'FUTURA'
              AND d.closingDate <= :today
            """)
    List<Debt> findInstallmentsToActivate(@Param("today") LocalDate today);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.id = :id
              AND d.deleted = false
              AND (d.creditorUser = :user OR d.debtorUser = :user OR d.creator = :user)
            """)
    Optional<Debt> findByIdForUser(@Param("id") UUID id, @Param("user") User user);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT d FROM Debt d
            WHERE d.id = :id
              AND d.deleted = false
              AND (d.creditorUser = :user OR d.debtorUser = :user OR d.creator = :user)
            """)
    Optional<Debt> findByIdForUserWithLock(@Param("id") UUID id, @Param("user") User user);

    List<Debt> findByExpenseId(UUID expenseId);

    /** What is still owed, without the parents whose amount is already in their installments. */
    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.archived = false
              AND d.status NOT IN ('PAGADA', 'ARCHIVADA', 'BORRADOR')
              AND (d.creditorUser = :user OR d.debtorUser = :user)
              AND NOT EXISTS (SELECT c FROM Debt c WHERE c.parentDebt = d)
            ORDER BY d.dueDate ASC NULLS FIRST, d.createdAt
            """)
    List<Debt> findOutstanding(@Param("user") User user);

    List<Debt> findByParentDebt(Debt parentDebt);

    List<Debt> findByParentDebtOrderByInstallmentNumberAsc(Debt parentDebt);

    List<Debt> findByParentDebtAndDeletedFalseOrderByInstallmentNumberAsc(Debt parentDebt);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.archived = false
              AND d.parentDebt IS NULL
              AND d.status NOT IN ('PAGADA', 'ARCHIVADA', 'BORRADOR')
              AND (d.creditorUser = :user OR d.debtorUser = :user OR d.creator = :user)
            """)
    List<Debt> findActiveAndFutureForUser(@Param("user") User user);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.archived = false
              AND d.parentDebt IS NULL
              AND d.status NOT IN ('PAGADA', 'ARCHIVADA', 'BORRADOR')
              AND (d.creditorContact = :contact OR d.debtorContact = :contact)
            """)
    List<Debt> findActiveAndFutureForContact(@Param("contact") Contact contact);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND (d.creditorContact = :contact OR d.debtorContact = :contact)
            """)
    List<Debt> findAllForContact(@Param("contact") Contact contact);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.archived = false
              AND d.parentDebt IS NULL
              AND d.status IN ('ACTIVA', 'VENCIDA', 'FUTURA', 'PARCIALMENTE_PAGADA')
              AND (d.creditorContact = :contact OR d.debtorContact = :contact)
            ORDER BY d.dueDate ASC NULLS LAST
            """)
    List<Debt> findActiveDebtsForContact(@Param("contact") Contact contact);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.archived = false
              AND d.parentDebt IS NULL
              AND d.status IN ('ACTIVA', 'VENCIDA', 'FUTURA', 'PARCIALMENTE_PAGADA')
              AND (d.creditorUser = :user OR d.debtorUser = :user)
            ORDER BY d.dueDate ASC NULLS LAST
            """)
    List<Debt> findActiveDebtsForLinkedUser(@Param("user") User user);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            WHERE d.deleted = false
              AND d.archived = false
              AND d.status IN ('FUTURA', 'ACTIVA', 'VENCIDA', 'PARCIALMENTE_PAGADA')
              AND (d.creditorContact = :contact OR d.debtorContact = :contact)
            """)
    List<Debt> findActiveForContact(@Param("contact") Contact contact);

    @Query("""
            SELECT d FROM Debt d
            LEFT JOIN FETCH d.creditorUser
            LEFT JOIN FETCH d.debtorUser
            LEFT JOIN FETCH d.creditorContact
            LEFT JOIN FETCH d.debtorContact
            LEFT JOIN FETCH d.parentDebt
            WHERE d.deleted = false
              AND d.archived = false
              AND d.status NOT IN ('PAGADA', 'ARCHIVADA', 'BORRADOR', 'CANCELADA', 'VENCIDA')
              AND (d.installmentCount IS NULL OR d.installmentCount = 0)
              AND (d.creditorUser = :user OR d.debtorUser = :user OR d.creator = :user)
            """)
    Page<Debt> findChildInstallmentsForUser(@Param("user") User user, Pageable pageable);

    @Modifying
    @Query("UPDATE Debt d SET d.creditorContact = NULL WHERE d.creditorContact = :contact")
    void clearCreditorContact(@Param("contact") Contact contact);

    @Modifying
    @Query("UPDATE Debt d SET d.debtorContact = NULL WHERE d.debtorContact = :contact")
    void clearDebtorContact(@Param("contact") Contact contact);
}
