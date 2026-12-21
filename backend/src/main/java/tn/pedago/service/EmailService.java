package tn.pedago.service;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import tn.pedago.web.ApiException;

@Service
public class EmailService {
    private final ObjectProvider<JavaMailSender> senderProvider;
    private final String smtpHost;
    private final String from;

    public EmailService(
            ObjectProvider<JavaMailSender> senderProvider,
            @Value("${spring.mail.host:}") String smtpHost,
            @Value("${app.mail-from:}") String from) {
        this.senderProvider = senderProvider;
        this.smtpHost = smtpHost;
        this.from = from;
    }

    public void send(String recipient, String subject, String content) {
        JavaMailSender sender = senderProvider.getIfAvailable();
        if (sender == null || smtpHost.isBlank() || from.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Email verification is not configured");
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(recipient);
            message.setSubject(subject);
            message.setText(content);
            sender.send(message);
        } catch (org.springframework.mail.MailException ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Could not send verification email");
        }
    }
}
