package com.saldo.category.service;

import com.saldo.category.dto.CategoryDto;
import com.saldo.category.dto.CreateCategoryRequest;
import com.saldo.category.model.Category;
import com.saldo.category.model.CategoryType;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.common.SecurityUtils;
import com.saldo.user.model.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final SecurityUtils securityUtils;

    @Transactional(readOnly = true)
    public List<CategoryDto> listAvailable(CategoryType type) {
        User user = securityUtils.getCurrentUser();
        List<Category> categories = (type != null)
                ? categoryRepository.findAllAvailableForUserAndType(user, type)
                : categoryRepository.findAllAvailableForUser(user);
        return categories.stream().map(this::toDto).toList();
    }

    @Transactional
    public CategoryDto create(CreateCategoryRequest req) {
        User user = securityUtils.getCurrentUser();
        Category category = Category.builder()
                .user(user)
                .name(req.name().trim())
                .type(req.type())
                .icon(req.icon())
                .color(req.color())
                .build();
        return toDto(categoryRepository.save(category));
    }

    public CategoryDto toDto(Category category) {
        return new CategoryDto(
                category.getId(),
                category.getName(),
                category.getType(),
                category.getIcon(),
                category.getColor(),
                category.getUser() == null
        );
    }
}
