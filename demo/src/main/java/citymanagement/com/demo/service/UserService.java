package citymanagement.com.demo.service;

import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class UserService {
    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User createUser(User user) {
        return userRepository.save(user);
    }

    public User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Utilizatorul cu email-ul " + email + " nu a fost găsit!"));
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public User getUserByAuth0Id(String auth0Id) {
        return userRepository.findByAuth0Id(auth0Id)
                .orElseThrow(() -> new RuntimeException("Utilizatorul nu a fost găsit!"));
    }

    @Transactional
    public User getOrCreateUser(String auth0Id, String email) {
        return getOrCreateUser(auth0Id, email, null);
    }

    @Transactional
    public User getOrCreateUser(String auth0Id, String email, String fullName) {
        User user = userRepository.findByAuth0Id(auth0Id).orElseGet(() -> {
            User newUser = new User();
            newUser.setAuth0Id(auth0Id);
            return newUser;
        });

        boolean changed = user.getId() == null;

        if (email != null && !email.isBlank() && (user.getEmail() == null || user.getEmail().isBlank())) {
            user.setEmail(email.trim());
            changed = true;
        }

        String resolvedName = resolveDisplayName(fullName, user.getEmail());
        if (resolvedName != null && !resolvedName.isBlank()
                && (user.getFullName() == null || user.getFullName().isBlank())) {
            user.setFullName(resolvedName);
            changed = true;
        }

        return changed ? userRepository.save(user) : user;
    }

    private String resolveDisplayName(String fullName, String email) {
        if (fullName != null && !fullName.isBlank() && !fullName.contains("@")) {
            return fullName.trim();
        }
        String source = (fullName != null && fullName.contains("@")) ? fullName : email;
        if (source == null || !source.contains("@")) {
            return null;
        }
        String localPart = source.substring(0, source.indexOf('@'));
        return Arrays.stream(localPart.split("[._-]+"))
                .filter(part -> !part.isBlank())
                .map(part -> Character.toUpperCase(part.charAt(0)) + part.substring(1).toLowerCase())
                .collect(Collectors.joining(" "));
    }
}