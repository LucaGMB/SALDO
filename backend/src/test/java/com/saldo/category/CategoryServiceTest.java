package com.saldo.category;

import com.saldo.category.dto.CategoryDto;
import com.saldo.category.dto.CreateCategoryRequest;
import com.saldo.category.model.Category;
import com.saldo.category.model.CategoryType;
import com.saldo.category.repository.CategoryRepository;
import com.saldo.category.service.CategoryService;
import com.saldo.common.SecurityUtils;
import com.saldo.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {

    @Mock private CategoryRepository categoryRepository;
    @Mock private SecurityUtils securityUtils;

    @InjectMocks
    private CategoryService categoryService;

    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder().id(UUID.randomUUID()).email("user@test.local").displayName("Test User").build();
    }

    @Test
    void listAvailable_withNullType_callsFindAllAvailableForUser() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(categoryRepository.findAllAvailableForUser(user)).thenReturn(List.of(
                Category.builder().id(UUID.randomUUID()).user(null).name("Supermercado")
                        .type(CategoryType.EXPENSE).icon("cart").color("#FF0000").build()));

        List<CategoryDto> result = categoryService.listAvailable(null);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).name()).isEqualTo("Supermercado");
        verify(categoryRepository).findAllAvailableForUser(user);
        verify(categoryRepository, never()).findAllAvailableForUserAndType(any(), any());
    }

    @Test
    void listAvailable_withType_callsFindAllAvailableForUserAndType() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(categoryRepository.findAllAvailableForUserAndType(user, CategoryType.INCOME)).thenReturn(List.of(
                Category.builder().id(UUID.randomUUID()).user(user).name("Sueldo")
                        .type(CategoryType.INCOME).build()));

        List<CategoryDto> result = categoryService.listAvailable(CategoryType.INCOME);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).type()).isEqualTo(CategoryType.INCOME);
        verify(categoryRepository).findAllAvailableForUserAndType(user, CategoryType.INCOME);
        verify(categoryRepository, never()).findAllAvailableForUser(any());
    }

    @Test
    void create_trimsNameAndMapsFields() {
        when(securityUtils.getCurrentUser()).thenReturn(user);
        when(categoryRepository.save(any(Category.class))).thenAnswer(inv -> {
            Category c = inv.getArgument(0);
            c.setId(UUID.randomUUID());
            return c;
        });

        CreateCategoryRequest req = new CreateCategoryRequest("  Delivery  ", CategoryType.EXPENSE, "food", "#00FF00");

        CategoryDto result = categoryService.create(req);

        ArgumentCaptor<Category> captor = ArgumentCaptor.forClass(Category.class);
        verify(categoryRepository).save(captor.capture());
        Category saved = captor.getValue();

        assertThat(saved.getName()).isEqualTo("Delivery");
        assertThat(saved.getType()).isEqualTo(CategoryType.EXPENSE);
        assertThat(saved.getIcon()).isEqualTo("food");
        assertThat(saved.getColor()).isEqualTo("#00FF00");
        assertThat(saved.getUser()).isEqualTo(user);
        assertThat(result.name()).isEqualTo("Delivery");
        assertThat(result.isSystemDefault()).isFalse();
    }

    @Test
    void toDto_systemCategoryWhenUserNull() {
        CategoryDto dto = categoryService.toDto(
                Category.builder().id(UUID.randomUUID()).user(null).name("Transporte")
                        .type(CategoryType.EXPENSE).build());

        assertThat(dto.isSystemDefault()).isTrue();
    }

    @Test
    void toDto_userCategoryWhenUserPresent() {
        CategoryDto dto = categoryService.toDto(
                Category.builder().id(UUID.randomUUID()).user(user).name("Mascotas")
                        .type(CategoryType.EXPENSE).build());

        assertThat(dto.isSystemDefault()).isFalse();
    }
}
