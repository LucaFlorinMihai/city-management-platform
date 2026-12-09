package citymanagement.com.demo.controller;

import citymanagement.com.demo.exception.ResourceNotFoundException;
import citymanagement.com.demo.model.Category;
import citymanagement.com.demo.repository.CategoryRepository;
import citymanagement.com.demo.service.AuthorizationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {

    private final CategoryRepository categoryRepository;
    private final AuthorizationService authorizationService;

    public CategoryController(CategoryRepository categoryRepository,
                              AuthorizationService authorizationService) {
        this.categoryRepository = categoryRepository;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<List<Category>> getAllCategories() {
        return ResponseEntity.ok(categoryRepository.findAll());
    }

    @PostMapping
    public ResponseEntity<Category> createCategory(
            @RequestBody Category category,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        if (category.getName() == null || category.getName().isBlank()
                || category.getDepartment() == null
                || category.getSlaHours() == null
                || category.getDefaultSeverity() == null) {
            throw new IllegalArgumentException("Numele, departamentul, SLA și severitatea sunt obligatorii.");
        }
        return ResponseEntity.ok(categoryRepository.save(category));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Category> updateCategory(
            @PathVariable Long id,
            @RequestBody Category updated,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        Category cat = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Categoria nu a fost găsită!"));
        if (updated.getName() != null && !updated.getName().isBlank()) {
            cat.setName(updated.getName());
        }
        if (updated.getSlaHours() != null) {
            cat.setSlaHours(updated.getSlaHours());
        }
        if (updated.getDefaultSeverity() != null) {
            cat.setDefaultSeverity(updated.getDefaultSeverity());
        }
        if (updated.getDepartment() != null) {
            cat.setDepartment(updated.getDepartment());
        }
        return ResponseEntity.ok(categoryRepository.save(cat));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCategory(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        if (!categoryRepository.existsById(id)) {
            throw new ResourceNotFoundException("Categoria nu a fost găsită!");
        }
        categoryRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
