package com.playtesting.platform.service;

import com.playtesting.platform.dto.GameRequestDto;
import com.playtesting.platform.dto.GameResponseDto;
import com.playtesting.platform.entity.Game;
import com.playtesting.platform.entity.GameStatus;
import com.playtesting.platform.entity.Role;
import com.playtesting.platform.entity.User;
import com.playtesting.platform.repository.GameRepository;
import com.playtesting.platform.repository.AnswerRepository;
import com.playtesting.platform.repository.FormRepository;
import com.playtesting.platform.repository.QuestionRepository;
import com.playtesting.platform.repository.ResponseRepository;
import com.playtesting.platform.repository.UserRepository;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.util.StringUtils;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class GameService {

    private static final Logger LOGGER = LoggerFactory.getLogger(GameService.class);
    private final GameRepository gameRepository;
    private final AnswerRepository answerRepository;
    private final FormRepository formRepository;
    private final QuestionRepository questionRepository;
    private final UserRepository userRepository;
    private final ResponseRepository responseRepository;
    private final FileStorageService fileStorageService;

    public GameService(
            GameRepository gameRepository,
            AnswerRepository answerRepository,
            FormRepository formRepository,
            QuestionRepository questionRepository,
            UserRepository userRepository,
            ResponseRepository responseRepository,
            FileStorageService fileStorageService) {
        this.gameRepository = gameRepository;
        this.answerRepository = answerRepository;
        this.formRepository = formRepository;
        this.questionRepository = questionRepository;
        this.userRepository = userRepository;
        this.responseRepository = responseRepository;
        this.fileStorageService = fileStorageService;
    }

    @Transactional
    public GameResponseDto create(GameRequestDto request, MultipartFile file, String username) {
        return create(request, file, null, username);
    }

    @Transactional
    public GameResponseDto create(
            GameRequestDto request, MultipartFile file, MultipartFile coverImage, String username) {
        User creator = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No se encontró el usuario."));
        if (creator.getRole() != Role.CREATOR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo los creadores pueden publicar juegos.");
        }

        fileStorageService.validatePrototype(file);
        fileStorageService.validateCoverImage(coverImage);
        Game game = new Game();
        game.setCreator(creator);
        game.setStatus(GameStatus.EN_REVISION);
        game.setTitle(request.title().trim());
        game.setDescription(request.description().trim());
        game.setGenre(request.genre().trim());
        game.setVersion("1.0");
        game.setVersionUpdatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        game.setReleaseNotes(normalizeReleaseNotes(request.releaseNotes()));
        game.setPlatform(request.platform());
        game.setFilePathOrUrl(fileStorageService.store(file));
        game.setCoverImagePath(fileStorageService.storeCoverImage(coverImage));
        return toResponse(gameRepository.save(game));
    }

    @Transactional(readOnly = true)
    public List<GameResponseDto> findAll(String search, String platform, String status) {
        return findAll(search, platform, status, null);
    }

    @Transactional(readOnly = true)
    public List<GameResponseDto> findAll(String search, String platform, String status, String username) {
        User requester = StringUtils.hasText(username)
                ? userRepository.findByUsernameIgnoreCase(username).orElse(null)
                : null;
        Long testerId = requester != null && requester.getRole() == Role.TESTER
                ? requester.getId()
                : null;
        return gameRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(game -> isVisibleInCatalog(game, requester))
                .filter(game -> matchesSearch(game, search))
                .filter(game -> matchesPlatform(game, platform))
                .filter(game -> matchesStatus(game, status))
                .map(game -> toResponse(
                        game,
                        testerId != null && responseRepository.existsByTesterIdAndFormGameIdAndEvaluatedVersion(
                                testerId, game.getId(), game.getVersion())))
                .toList();
    }

    @Transactional
    public GameResponseDto updateFile(Long id, String version, MultipartFile file, String username) {
        return updateFile(id, version, null, file, username);
    }

    @Transactional
    public GameResponseDto updateFile(
            Long id, String version, String releaseNotes, MultipartFile file, String username) {
        return updateFile(id, version, releaseNotes, file, null, username);
    }

    @Transactional
    public GameResponseDto updateFile(
            Long id,
            String version,
            String releaseNotes,
            MultipartFile file,
            MultipartFile coverImage,
            String username) {
        Game game = findEntityById(id);
        verifyOwnership(game, username);
        String updatedVersion = StringUtils.hasText(version) ? version.trim() : game.getVersion();
        if (version != null && !StringUtils.hasText(version)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La versión no puede estar vacía.");
        }
        if (StringUtils.hasText(version)) {
            if (version.trim().length() > 20) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "La versión no puede superar los 20 caracteres.");
            }
            if (!version.trim().matches("(?i)v?\\d+(\\.\\d+){1,2}")) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Ingresa una versión válida, por ejemplo 1.0 o v1.2.");
            }
        }
        String updatedReleaseNotes = releaseNotes != null
                ? normalizeReleaseNotes(releaseNotes)
                : game.getReleaseNotes();
        boolean hasFile = file != null;
        boolean hasCoverImage = coverImage != null;
        if (hasFile) {
            fileStorageService.validatePrototype(file);
        }
        if (hasCoverImage) {
            fileStorageService.validateCoverImage(coverImage);
        }
        boolean metadataChanged = !Objects.equals(updatedVersion, game.getVersion())
                || !Objects.equals(updatedReleaseNotes, game.getReleaseNotes());
        if (!hasFile && !hasCoverImage && !metadataChanged) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Debes seleccionar un nuevo archivo, una nueva imagen de portada o modificar los datos de la versión.");
        }

        if (metadataChanged || hasFile) {
            game.setVersion(updatedVersion);
            game.setReleaseNotes(updatedReleaseNotes);
            game.setVersionUpdatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        }
        if (hasFile) {
            game.setFilePathOrUrl(fileStorageService.store(file));
        }
        if (hasCoverImage) {
            game.setCoverImagePath(fileStorageService.storeCoverImage(coverImage));
        }
        if (game.getStatus() == GameStatus.RECHAZADO) {
            game.setReviewNotes(null);
            game.setStatus(GameStatus.EN_REVISION);
        }
        return toResponse(gameRepository.save(game));
    }

    @Transactional
    public void delete(Long id, String username) {
        Game game = findEntityById(id);
        if (game.getCreator().getRole() != Role.CREATOR
                || !game.getCreator().getUsername().equalsIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo el creador propietario puede eliminar el juego.");
        }

        deleteGameAndRelatedContent(game);
    }

    @Transactional
    public void deleteByAdmin(Long id) {
        deleteGameAndRelatedContent(findEntityById(id));
    }

    private void deleteGameAndRelatedContent(Game game) {
        Long id = game.getId();
        String prototypePath = game.getFilePathOrUrl();
        String coverPath = game.getCoverImagePath();
        answerRepository.deleteByResponseFormGameId(id);
        responseRepository.deleteByFormGameId(id);
        questionRepository.deleteByFormGameId(id);
        formRepository.deleteByGameId(id);
        gameRepository.delete(game);

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                deleteStoredFileAfterCommit(prototypePath, id);
                deleteStoredFileAfterCommit(coverPath, id);
            }
        });
    }

    private void deleteStoredFileAfterCommit(String storedPath, Long gameId) {
        if (!StringUtils.hasText(storedPath)) {
            return;
        }
        try {
            fileStorageService.deleteStoredFile(storedPath);
        } catch (ResponseStatusException exception) {
            LOGGER.error("No se pudo eliminar un archivo asociado al juego {}", gameId, exception);
        }
    }

    @Transactional
    public GameResponseDto updateStatus(Long id, GameStatus status, String username) {
        return updateStatus(id, status, null, username);
    }

    @Transactional
    public GameResponseDto updateStatus(Long id, GameStatus status, String officialUrl, String username) {
        Game game = findEntityById(id);
        verifyOwnership(game, username);
        if (game.getStatus() == GameStatus.EN_REVISION || game.getStatus() == GameStatus.RECHAZADO) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Solo un administrador puede aprobar o rechazar un prototipo en revisión.");
        }
        if (status == GameStatus.EN_REVISION || status == GameStatus.RECHAZADO) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Solo un administrador puede cambiar el estado de revisión.");
        }
        game.setStatus(status);
        if (officialUrl != null) {
            game.setOfficialUrl(normalizeOfficialUrl(officialUrl));
        }
        return toResponse(gameRepository.save(game));
    }

    @Transactional(readOnly = true)
    public GameResponseDto findById(Long id, Authentication authentication) {
        Game game = findPreviewableEntity(id, authentication);
        return toResponse(game);
    }

    @Transactional(readOnly = true)
    public Game findEntityById(Long id) {
        return gameRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró el juego solicitado."));
    }

    @Transactional(readOnly = true)
    public Game findPreviewableEntity(Long id, Authentication authentication) {
        Game game = findEntityById(id);
        if (!isVisibleToRequester(game, authentication)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró el juego solicitado.");
        }
        return game;
    }

    @Transactional(readOnly = true)
    public Game findDownloadableEntity(Long id, Authentication authentication) {
        Game game = findEntityById(id);
        if (game.getStatus() == GameStatus.EN_REVISION && hasAdminRole(authentication)) {
            return game;
        }
        if (game.getStatus() == GameStatus.EN_REVISION || game.getStatus() == GameStatus.RECHAZADO) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Este prototipo no está disponible para descarga.");
        }
        if (game.getStatus() == GameStatus.EN_PLAYTESTING) {
            return game;
        }
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Solo el creador puede descargar un juego pausado o finalizado.");
        }
        verifyOwnership(game, authentication.getName());
        return game;
    }

    private boolean hasAdminRole(Authentication authentication) {
        return authentication != null && authentication.isAuthenticated()
                && authentication.getAuthorities().stream()
                        .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }

    private GameResponseDto toResponse(Game game) {
        return toResponse(game, false);
    }

    private GameResponseDto toResponse(Game game, boolean alreadyEvaluatedCurrentVersion) {
        return new GameResponseDto(
                game.getId(),
                game.getTitle(),
                game.getDescription(),
                game.getGenre(),
                game.getVersion(),
                game.getPlatform(),
                game.getStatus(),
                game.getFilePathOrUrl(),
                StringUtils.hasText(game.getCoverImagePath()),
                game.getReleaseNotes(),
                game.getOfficialUrl(),
                game.getCreator().getUsername(),
                game.getCreatedAt(),
                alreadyEvaluatedCurrentVersion,
                fileStorageService.getFileExtension(game.getFilePathOrUrl()),
                fileStorageService.getFormattedFileSize(game.getFilePathOrUrl()),
                game.getReviewNotes());
    }

    private boolean isVisibleInCatalog(Game game, User requester) {
        if (game.getStatus() != GameStatus.RECHAZADO) {
            return true;
        }
        return requester != null
                && (requester.getRole() == Role.ADMIN
                        || (requester.getRole() == Role.CREATOR
                                && game.getCreator().getId().equals(requester.getId())));
    }

    private boolean isVisibleToRequester(Game game, Authentication authentication) {
        if (game.getStatus() != GameStatus.RECHAZADO) {
            return true;
        }
        if (authentication == null || !authentication.isAuthenticated()
                || "anonymousUser".equals(authentication.getName())) {
            return false;
        }
        if (game.getCreator().getRole() == Role.CREATOR
                && game.getCreator().getUsername().equalsIgnoreCase(authentication.getName())) {
            return true;
        }
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }

    private String normalizeReleaseNotes(String releaseNotes) {
        if (!StringUtils.hasText(releaseNotes)) {
            return null;
        }
        String normalized = releaseNotes.trim();
        if (normalized.length() > 1000) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Las notas de versión no pueden superar los 1000 caracteres.");
        }
        return normalized;
    }

    private String normalizeOfficialUrl(String officialUrl) {
        if (!StringUtils.hasText(officialUrl)) {
            return null;
        }
        String normalized = officialUrl.trim();
        try {
            java.net.URI uri = java.net.URI.create(normalized);
            String scheme = uri.getScheme();
            if (!uri.isAbsolute()
                    || uri.getHost() == null
                    || !("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))) {
                throw new IllegalArgumentException("La URL debe comenzar con http:// o https:// y ser válida.");
            }
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Ingresa un enlace válido que comience con http:// o https://.", exception);
        }
        if (normalized.length() > 500) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "El enlace no puede superar los 500 caracteres.");
        }
        return normalized;
    }

    private boolean matchesSearch(Game game, String search) {
        if (!StringUtils.hasText(search)) {
            return true;
        }
        String normalized = search.trim().toLowerCase(Locale.ROOT);
        return (game.getTitle() != null && game.getTitle().toLowerCase(Locale.ROOT).contains(normalized))
                || (game.getDescription() != null
                        && game.getDescription().toLowerCase(Locale.ROOT).contains(normalized));
    }

    private boolean matchesPlatform(Game game, String platform) {
        if (!StringUtils.hasText(platform)) {
            return true;
        }
        String selectedPlatform = platform.trim();
        return game.getPlatform().name().equalsIgnoreCase(selectedPlatform)
                || ("WEB".equalsIgnoreCase(selectedPlatform) && game.getPlatform().name().equals("WEBGL"));
    }

    private boolean matchesStatus(Game game, String status) {
        return !StringUtils.hasText(status)
                || game.getStatus().name().equalsIgnoreCase(status.trim());
    }

    private void verifyOwnership(Game game, String username) {
        if (game.getCreator().getRole() != Role.CREATOR
                || !game.getCreator().getUsername().equalsIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo el creador del juego puede actualizarlo.");
        }
    }
}
