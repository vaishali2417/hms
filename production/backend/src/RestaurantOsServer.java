import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class RestaurantOsServer {
    private static final Map<String, Map<String, Object>> orders = new ConcurrentHashMap<>();
    private static final Map<String, Map<String, Object>> payments = new ConcurrentHashMap<>();
    private static final Set<String> idempotencyKeys = ConcurrentHashMap.newKeySet();

    public static void main(String[] args) throws IOException {
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8081"));
        Path staticRoot = Paths.get(args.length == 0 ? "frontend" : args[0]).toAbsolutePath();
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api/v1/health", exchange -> json(exchange, 200, "{\"status\":\"UP\",\"timestamp\":\""
                + Instant.now() + "\"}"));
        server.createContext("/api/v1/orders", exchange -> handleOrders(exchange));
        server.createContext("/api/v1/kitchen", exchange -> handleKitchen(exchange));
        server.createContext("/api/v1/payments", exchange -> handlePayments(exchange));
        server.createContext("/", exchange -> serveStatic(exchange, staticRoot));
        server.setExecutor(null);
        server.start();
        System.out.println("RestaurantOS production baseline listening on http://localhost:" + port);
        System.out.println("Serving frontend from " + staticRoot);
    }

    private static void handleOrders(HttpExchange exchange) throws IOException {
        if (!hasAccess(exchange, "order")) {
            json(exchange, 403, "{\"error\":\"Role cannot manage orders\"}");
            return;
        }
        if (!"POST".equals(exchange.getRequestMethod())) {
            json(exchange, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String tenant = requireHeader(exchange, "X-Restaurant-Id");
        String branch = requireHeader(exchange, "X-Branch-Id");
        String table = requireHeader(exchange, "X-Table-Id");
        String session = requireHeader(exchange, "X-Session-Id");
        String idempotencyKey = requireHeader(exchange, "Idempotency-Key");
        if (tenant == null || branch == null || table == null || session == null || idempotencyKey == null) {
            json(exchange, 400, "{\"error\":\"Restaurant, branch, table, session and idempotency headers are required\"}");
            return;
        }
        if (!idempotencyKeys.add(tenant + ":" + idempotencyKey)) {
            json(exchange, 409, "{\"error\":\"Duplicate order submission\",\"idempotencyKey\":\""
                    + escape(idempotencyKey) + "\"}");
            return;
        }
        String body = readBody(exchange);
        String orderId = UUID.randomUUID().toString();
        Map<String, Object> order = new LinkedHashMap<>();
        order.put("orderId", orderId);
        order.put("restaurantId", tenant);
        order.put("branchId", branch);
        order.put("tableId", table);
        order.put("sessionId", session);
        order.put("status", "NEW");
        order.put("createdAt", Instant.now().toString());
        order.put("payload", body);
        orders.put(orderId, order);
        json(exchange, 201, "{\"orderId\":\"" + orderId
                + "\",\"status\":\"NEW\",\"message\":\"Order created and sent to the kitchen\"}");
    }

    private static void handleKitchen(HttpExchange exchange) throws IOException {
        String role = requireHeader(exchange, "X-User-Role");
        if (!"Kitchen Staff".equals(role) && !"Restaurant Manager".equals(role)
                && !"Restaurant Owner".equals(role) && !"Super Admin".equals(role)) {
            json(exchange, 403, "{\"error\":\"Role cannot access kitchen operations\"}");
            return;
        }
        String tenant = requireHeader(exchange, "X-Restaurant-Id");
        if (tenant == null) {
            json(exchange, 400, "{\"error\":\"Restaurant header is required\"}");
            return;
        }
        if ("GET".equals(exchange.getRequestMethod())) {
            json(exchange, 200, "{\"restaurantId\":\"" + escape(tenant)
                    + "\",\"orders\":[{\"orderId\":\"1048\",\"status\":\"NEW\",\"table\":\"Table 04\",\"station\":\"Main Kitchen\"}]}");
            return;
        }
        if ("PATCH".equals(exchange.getRequestMethod())) {
            String query = exchange.getRequestURI().getQuery();
            String status = query == null ? null : Arrays.stream(query.split("&"))
                    .filter(part -> part.startsWith("status="))
                    .map(part -> part.substring("status=".length()))
                    .findFirst().orElse(null);
            if (status == null) {
                json(exchange, 400, "{\"error\":\"status query parameter is required\"}");
                return;
            }
            if (!Arrays.asList("NEW","ACCEPTED","PREPARING","READY","SERVED","CANCELLED").contains(status)) {
                json(exchange, 400, "{\"error\":\"Invalid kitchen status\"}");
                return;
            }
            json(exchange, 200, "{\"status\":\"" + escape(status) + "\",\"updated\":true}");
            return;
        }
        json(exchange, 405, "{\"error\":\"Method not allowed\"}");
    }

    private static void handlePayments(HttpExchange exchange) throws IOException {
        if (!hasAccess(exchange, "payment")) {
            json(exchange, 403, "{\"error\":\"Role cannot manage payments\"}");
            return;
        }
        if (!"POST".equals(exchange.getRequestMethod())) {
            json(exchange, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String tenant = requireHeader(exchange, "X-Restaurant-Id");
        String idempotencyKey = requireHeader(exchange, "Idempotency-Key");
        if (tenant == null || idempotencyKey == null) {
            json(exchange, 400, "{\"error\":\"Tenant and idempotency headers are required\"}");
            return;
        }
        if (!idempotencyKeys.add(tenant + ":payment:" + idempotencyKey)) {
            json(exchange, 409, "{\"error\":\"Duplicate payment submission\"}");
            return;
        }
        String body = readBody(exchange);
        String paymentId = UUID.randomUUID().toString();
        Map<String, Object> payment = new LinkedHashMap<>();
        payment.put("paymentId", paymentId);
        payment.put("restaurantId", tenant);
        payment.put("status", "PENDING_VERIFICATION");
        payment.put("payload", body);
        payments.put(paymentId, payment);
        json(exchange, 201, "{\"paymentId\":\"" + paymentId
                + "\",\"status\":\"PENDING_VERIFICATION\",\"message\":\"Verify payment through the gateway webhook\"}");
    }

    private static void serveStatic(HttpExchange exchange, Path staticRoot) throws IOException {
        if (!"GET".equals(exchange.getRequestMethod()) && !"HEAD".equals(exchange.getRequestMethod())) {
            json(exchange, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String requested = exchange.getRequestURI().getPath();
        if (requested.equals("/")) requested = "/index.html";
        Path file = staticRoot.resolve(requested.substring(1)).normalize();
        if (!file.startsWith(staticRoot) || !Files.isRegularFile(file)) {
            json(exchange, 404, "{\"error\":\"Not found\"}");
            return;
        }
        Headers headers = exchange.getResponseHeaders();
        headers.set("Content-Type", contentType(file.toString()));
        headers.set("Cache-Control", "no-cache");
        if ("HEAD".equals(exchange.getRequestMethod())) {
            exchange.sendResponseHeaders(200, -1);
            exchange.close();
            return;
        }
        byte[] bytes = Files.readAllBytes(file);
        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(bytes);
        }
    }

    private static void json(HttpExchange exchange, int status, String body) throws IOException {
        Headers headers = exchange.getResponseHeaders();
        headers.set("Content-Type", "application/json");
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("X-Frame-Options", "DENY");
        headers.set("Cache-Control", "no-store");
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(bytes);
        }
    }

    private static String readBody(HttpExchange exchange) throws IOException {
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(exchange.getRequestBody(), StandardCharsets.UTF_8))) {
            StringBuilder result = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) result.append(line);
            return result.toString();
        }
    }

    private static String requireHeader(HttpExchange exchange, String name) {
        List<String> values = exchange.getRequestHeaders().get(name);
        return values == null || values.isEmpty() ? null : values.get(0);
    }

    private static boolean hasAccess(HttpExchange exchange, String operation) {
        String role = requireHeader(exchange, "X-User-Role");
        if (role == null) return false;
        if ("Super Admin".equals(role) || "Restaurant Owner".equals(role)
                || "Restaurant Manager".equals(role)) return true;
        if ("order".equals(operation)) {
            return "Cashier".equals(role) || "Waiter".equals(role)
                    || "Kitchen Staff".equals(role) || "Customer".equals(role);
        }
        if ("payment".equals(operation)) {
            return "Cashier".equals(role) || "Customer".equals(role);
        }
        return false;
    }

    private static String contentType(String fileName) {
        if (fileName.endsWith(".html")) return "text/html; charset=utf-8";
        if (fileName.endsWith(".css")) return "text/css; charset=utf-8";
        if (fileName.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (fileName.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
