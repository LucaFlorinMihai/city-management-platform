package citymanagement.com.demo.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "incident_comments")
public class Comment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "incident_id", nullable = false)
    private Incident incident;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    @JsonIgnoreProperties(value = {"email", "auth0Id", "role"}, allowSetters = true)
    private User author;

    @Column(nullable = false, length = 1000)
    private String commentText;

    private Boolean isInternal = false;

    private LocalDateTime createdAt = LocalDateTime.now();

    public Comment() {}

    public static CommentBuilder builder() {
        return new CommentBuilder();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Incident getIncident() { return incident; }
    public void setIncident(Incident incident) { this.incident = incident; }
    public User getAuthor() { return author; }
    public void setAuthor(User author) { this.author = author; }
    public String getCommentText() { return commentText; }
    public void setCommentText(String commentText) { this.commentText = commentText; }
    public Boolean getIsInternal() { return isInternal; }
    public void setIsInternal(Boolean isInternal) { this.isInternal = isInternal; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public static class CommentBuilder {
        private final Comment comment = new Comment();

        public CommentBuilder incident(Incident incident) { comment.setIncident(incident); return this; }
        public CommentBuilder author(User author) { comment.setAuthor(author); return this; }
        public CommentBuilder commentText(String commentText) { comment.setCommentText(commentText); return this; }
        public CommentBuilder isInternal(Boolean isInternal) { comment.setIsInternal(isInternal); return this; }
        public Comment build() { return comment; }
    }
}