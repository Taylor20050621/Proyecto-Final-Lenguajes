package com.playtesting.platform.service;

import com.playtesting.platform.dto.AdminDashboardDto;
import com.playtesting.platform.dto.AdminAnswerDto;
import com.playtesting.platform.dto.AdminFormDto;
import com.playtesting.platform.dto.AdminGameDto;
import com.playtesting.platform.dto.AdminGameReviewRequest;
import com.playtesting.platform.dto.AdminResponseDto;
import com.playtesting.platform.dto.AdminUserDto;
import com.playtesting.platform.entity.Form;
import com.playtesting.platform.entity.Game;
import com.playtesting.platform.entity.GameStatus;
import com.playtesting.platform.entity.Role;
import com.playtesting.platform.entity.User;
import com.playtesting.platform.repository.AnswerRepository;
import com.playtesting.platform.repository.FormRepository;
import com.playtesting.platform.repository.GameRepository;
import com.playtesting.platform.repository.QuestionRepository;
import com.playtesting.platform.repository.ResponseRepository;
import com.playtesting.platform.repository.UserRepository;
import java.util.List;
import org.springframework.util.StringUtils;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminService {

    private final UserRepository userRepository;
    private final GameRepository gameRepository;
    private final FormRepository formRepository;
    private final ResponseRepository responseRepository;
    private final QuestionRepository questionRepository;
    private final AnswerRepository answerRepository;
    private final GameService gameService;

    public AdminService(
            UserRepository userRepository,
            GameRepository gameRepository,
            FormRepository formRepository,
            ResponseRepository responseRepository,
            QuestionRepository questionRepository,
            AnswerRepository answerRepository,
            GameService gameService) {
        this.userRepository = userRepository;
        this.gameRepository = gameRepository;
        this.formRepository = formRepository;
        this.responseRepository = responseRepository;
        this.questionRepository = questionRepository;
        this.answerRepository = answerRepository;
        this.gameService = gameService;
    }

    @Transactional(readOnly = true)
    public AdminDashboardDto getDashboard() {
        List<Game> games = gameRepository.findAllByOrderByCreatedAtDesc();
        return new AdminDashboardDto(
                userRepository.count(),
                userRepository.countByRole(Role.CREATOR),
                userRepository.countByRole(Role.TESTER),
                userRepository.countByRole(Role.ADMIN),
                games.size(),
                games.stream().filter(game -> game.getStatus() == GameStatus.EN_REVISION).count(),
                games.stream().filter(game -> game.getStatus() == GameStatus.EN_PLAYTESTING).count(),
                games.stream().filter(game -> game.getStatus() == GameStatus.PAUSADO).count(),
                games.stream().filter(game -> game.getStatus() == GameStatus.FINALIZADO).count(),
                games.stream().filter(game -> game.getStatus() == GameStatus.RECHAZADO).count(),
                formRepository.count(),
                responseRepository.count(),
                games.stream().limit(8).map(this::toAdminGame).toList(),
                responseRepository.findAllByOrderBySubmittedAtDesc().stream()
                        .limit(8).map(this::toAdminResponse).toList());
    }

    @Transactional(readOnly = true)
    public List<AdminUserDto> getUsers() {
        return userRepository.findAllByOrderByCreatedAtDesc().stream().map(this::toAdminUser).toList();
    }

    @Transactional
    public AdminUserDto changeUserRole(Long id, Role role, String actingUsername) {
        User user = findUser(id);
        if (user.getUsername().equalsIgnoreCase(actingUsername) && role != Role.ADMIN) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "No puedes quitarte tu propio rol de administrador.");
        }
        user.setRole(role);
        return toAdminUser(userRepository.save(user));
    }

    @Transactional
    public AdminUserDto changeUserStatus(Long id, boolean active, String actingUsername) {
        User user = findUser(id);
        if (user.getUsername().equalsIgnoreCase(actingUsername) && !active) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "No puedes suspender tu propia cuenta de administrador.");
        }
        user.setActive(active);
        return toAdminUser(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public List<AdminGameDto> getGames() {
        return gameRepository.findAllByOrderByCreatedAtDesc().stream().map(this::toAdminGame).toList();
    }

    @Transactional
    public AdminGameDto changeGameStatus(Long id, GameStatus status) {
        Game game = findGame(id);
        if (game.getStatus() == GameStatus.EN_REVISION || game.getStatus() == GameStatus.RECHAZADO
                || status == GameStatus.EN_REVISION || status == GameStatus.RECHAZADO) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Usa las acciones de revisión para aprobar o rechazar este prototipo.");
        }
        game.setStatus(status);
        return toAdminGame(gameRepository.save(game));
    }

    @Transactional
    public AdminGameDto reviewGame(Long id, AdminGameReviewRequest request) {
        Game game = findGame(id);
        if (game.getStatus() != GameStatus.EN_REVISION) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Solo se pueden revisar prototipos que estén En Revisión.");
        }
        if (Boolean.TRUE.equals(request.approved())) {
            game.setStatus(GameStatus.EN_PLAYTESTING);
            game.setReviewNotes(null);
        } else {
            String notes = request.reviewNotes() == null ? "" : request.reviewNotes().trim();
            if (!StringUtils.hasText(notes)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Escribe un motivo breve para rechazar el prototipo.");
            }
            if (notes.length() > 500) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "El motivo no puede superar los 500 caracteres.");
            }
            game.setStatus(GameStatus.RECHAZADO);
            game.setReviewNotes(notes);
        }
        return toAdminGame(gameRepository.save(game));
    }

    @Transactional
    public void deleteGame(Long id) {
        gameService.deleteByAdmin(id);
    }

    @Transactional(readOnly = true)
    public List<AdminFormDto> getForms() {
        return formRepository.findAllByOrderByCreatedAtDesc().stream().map(this::toAdminForm).toList();
    }

    @Transactional
    public void deleteForm(Long id) {
        Form form = formRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró el formulario."));
        answerRepository.deleteByResponseFormId(id);
        responseRepository.deleteByFormId(id);
        questionRepository.deleteByFormId(id);
        formRepository.delete(form);
    }

    @Transactional(readOnly = true)
    public List<AdminResponseDto> getResponses() {
        return responseRepository.findAllForAdminReport().stream().map(this::toAdminResponse).toList();
    }

    @Transactional
    public void deleteResponse(Long id) {
        if (!responseRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró la evaluación.");
        }
        answerRepository.deleteByResponseId(id);
        responseRepository.deleteById(id);
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró el usuario."));
    }

    private Game findGame(Long id) {
        return gameRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró el juego."));
    }

    private AdminUserDto toAdminUser(User user) {
        return new AdminUserDto(
                user.getId(), user.getUsername(), user.getEmail(), user.getRole(),
                user.getPoints(), user.isActive(), user.getCreatedAt());
    }

    private AdminGameDto toAdminGame(Game game) {
        return new AdminGameDto(
                game.getId(), game.getTitle(), game.getGenre(),
                game.getCreator().getUsername(), game.getCreator().getEmail(),
                game.getPlatform(), game.getVersion(), game.getStatus(), game.getCreatedAt(), game.getReviewNotes());
    }

    private AdminFormDto toAdminForm(Form form) {
        return new AdminFormDto(
                form.getId(), form.getTitle(), form.getDescription(), form.getGame().getId(),
                form.getGame().getTitle(), form.getGame().getCreator().getUsername(),
                form.isActive(), form.getQuestions().size(), form.getCreatedAt());
    }

    private AdminResponseDto toAdminResponse(com.playtesting.platform.entity.Response response) {
        Game game = response.getForm().getGame();
        return new AdminResponseDto(
                response.getId(), response.getForm().getId(), game.getId(), response.getTester().getId(),
                response.getForm().getTitle(), game.getTitle(), game.getCreator().getUsername(),
                game.getPlatform().name(), game.getGenre(), response.getTester().getUsername(),
                response.getTester().getEmail(), response.getEvaluatedVersion(), response.getAnswers().size(),
                response.getSubmittedAt(), response.getAnswers().stream()
                        .map(answer -> new AdminAnswerDto(
                                answer.getQuestion().getId(),
                                answer.getQuestion().getQuestionText(),
                                answer.getQuestion().getQuestionType(),
                                answer.getAnswerText() != null ? answer.getAnswerText()
                                        : answer.getNumericValue() != null
                                                ? answer.getNumericValue().toPlainString() : ""))
                        .toList());
    }
}
