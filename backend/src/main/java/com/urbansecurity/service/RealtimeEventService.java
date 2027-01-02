package com.urbansecurity.service;

import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Authenticated, user-scoped SSE channel manager.
 * - Unauthenticated clients (e.g. /login) ONLY receive public broadcasts (ANNOUNCEMENT_CHANGED).
 * - Private notifications & chat events are delivered EXCLUSIVELY to matching userId channels.
 */
@Service
public class RealtimeEventService {
    private record SseClient(SseEmitter emitter, Long userId, String roleCode) {}

    private final CopyOnWriteArrayList<SseClient> clients = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe(Long userId, String roleCode) {
        SseEmitter emitter = new SseEmitter(0L);
        SseClient client = new SseClient(emitter, userId, roleCode);
        clients.add(client);
        Runnable cleanup = () -> clients.remove(client);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(ex -> cleanup.run());
        try {
            emitter.send(SseEmitter.event().name("CONNECTED").data(Map.of(
                    "status", "ok",
                    "authenticated", userId != null
            )));
        } catch (Exception e) {
            clients.remove(client);
            safeComplete(emitter);
        }
        return emitter;
    }

    /** Public broadcast (only for system-wide public banners such as ANNOUNCEMENT_CHANGED). */
    public void broadcastPublic(String eventName, Map<String, Object> payload) {
        sendMatching(clients, eventName, payload);
    }

    /** Authenticated-only broadcast (e.g. public incident map refresh; never sent to guests). */
    public void broadcast(String eventName, Map<String, Object> payload) {
        List<SseClient> targets = clients.stream().filter(c -> c.userId() != null).toList();
        sendMatching(targets, eventName, payload);
    }

    /** Strict single-user delivery (private notifications, direct chat updates). */
    public void sendToUser(Long userId, String eventName, Map<String, Object> payload) {
        if (userId == null) return;
        List<SseClient> targets = clients.stream()
                .filter(c -> userId.equals(c.userId()))
                .toList();
        sendMatching(targets, eventName, payload);
    }

    /** Strict multi-user delivery to an explicit set of recipient IDs. */
    public void sendToUsers(Collection<Long> userIds, String eventName, Map<String, Object> payload) {
        if (userIds == null || userIds.isEmpty()) return;
        Set<Long> idSet = Set.copyOf(userIds);
        List<SseClient> targets = clients.stream()
                .filter(c -> c.userId() != null && idSet.contains(c.userId()))
                .toList();
        sendMatching(targets, eventName, payload);
    }

    private void sendMatching(List<SseClient> targets, String eventName, Map<String, Object> payload) {
        if (targets.isEmpty()) return;
        List<SseClient> dead = new ArrayList<>();
        for (SseClient client : targets) {
            try {
                client.emitter().send(SseEmitter.event().name(eventName).data(payload));
            } catch (Exception e) {
                dead.add(client);
                safeComplete(client.emitter());
            }
        }
        if (!dead.isEmpty()) {
            clients.removeAll(dead);
        }
    }

    private void safeComplete(SseEmitter emitter) {
        try {
            emitter.complete();
        } catch (Exception ignored) {
            // Already completed or aborted
        }
    }
}
