package com.saldo.category.repository;

import com.saldo.category.model.Category;
import com.saldo.category.model.CategoryType;
import com.saldo.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface CategoryRepository extends JpaRepository<Category, UUID> {

    @Query("SELECT c FROM Category c WHERE c.user IS NULL OR c.user = :user ORDER BY c.name ASC")
    List<Category> findAllAvailableForUser(@Param("user") User user);

    @Query("SELECT c FROM Category c WHERE (c.user IS NULL OR c.user = :user) AND c.type = :type ORDER BY c.name ASC")
    List<Category> findAllAvailableForUserAndType(@Param("user") User user, @Param("type") CategoryType type);

    @Query("SELECT c FROM Category c WHERE c.id = :id AND (c.user IS NULL OR c.user = :user)")
    java.util.Optional<Category> findAvailable(@Param("id") UUID id, @Param("user") User user);

    @Query("SELECT c FROM Category c WHERE c.user IS NULL AND LOWER(c.name) = LOWER(:name)")
    java.util.Optional<Category> findSystemCategoryByName(@Param("name") String name);
}
