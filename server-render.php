<?php
declare(strict_types=1);

/**
 * Server-side HTML fragment renderer for authenticated dashboard data.
 * Data is fetched by the browser using the signed-in Supabase session (RLS),
 * then sent here only for safe HTML rendering. This endpoint does not accept
 * credentials, write to Supabase, or perform financial operations.
 */
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function eg_h(mixed $value): string {
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
function eg_money(mixed $value): string {
    return '$' . number_format((float)$value, 2, '.', ',');
}
function eg_date(mixed $value, string $format): string {
    if (!$value) return '—';
    try { return (new DateTimeImmutable((string)$value))->format($format); }
    catch (Throwable) { return '—'; }
}
function eg_json_input(): array {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        http_response_code(405); exit('Method not allowed');
    }
    $raw = file_get_contents('php://input', false, null, 0, 1048577);
    if ($raw === false || strlen($raw) > 1048576) {
        http_response_code(413); exit('Payload too large');
    }
    $input = json_decode($raw, true);
    if (!is_array($input)) {
        http_response_code(400); exit('Invalid JSON payload');
    }
    return $input;
}

$input = eg_json_input();
$type = (string)($input['type'] ?? '');
$data = is_array($input['data'] ?? null) ? $input['data'] : [];

switch ($type) {
    case 'plans':
        $rows = array_values(array_filter($data, static function ($row) {
            return is_array($row)
                && ($row['is_active'] ?? true) !== false
                && !in_array(strtolower((string)($row['status'] ?? '')), ['inactive', 'disabled'], true);
        }));
        if (!$rows) {
            echo '<div class="plans-empty" role="status"><strong>No investment plans are currently available.</strong><p>Please check back later.</p></div>';
            break;
        }
        foreach ($rows as $index => $row) {
            $pick = static function (array $keys) use ($row) {
                foreach ($keys as $key) if (isset($row[$key]) && $row[$key] !== '') return $row[$key];
                return null;
            };
            $name = (string)($pick(['name', 'plan_name', 'title']) ?? 'Investment plan');
            $description = (string)($pick(['description']) ?? 'Explore the details of this investment package.');
            $min = (float)($pick(['min_amount', 'minimum_amount', 'min_investment', 'min_amount_usd']) ?? 0);
            $max = $pick(['max_amount', 'maximum_amount', 'max_investment', 'max_amount_usd']);
            $duration = (string)($pick(['duration_label', 'duration']) ?? 'Not specified');
            $rate = (float)($pick(['roi_percent', 'roi', 'rate']) ?? 0);
            $maxLabel = $max === null ? 'No maximum' : eg_money($max);
            $safeName = eg_h($name);
            $safeDuration = eg_h($duration);
            $safeDescription = eg_h($description);
            $rateLabel = rtrim(rtrim(number_format($rate, 2, '.', ''), '0'), '.');
            echo '<article class="plan-card"><div class="plan-top"><span class="plan-index">ELVARIS GLOBAL</span><span class="plan-index">PLAN ' . str_pad((string)($index + 1), 2, '0', STR_PAD_LEFT) . '</span></div>';
            echo '<h2>' . $safeName . '</h2><p class="plan-caption">' . $safeDescription . '</p>';
            echo '<div class="plan-rate">' . eg_h($rateLabel) . '<small>% ROI</small></div>';
            echo '<div class="plan-details"><div><span>Minimum</span><b>' . eg_money($min) . '</b></div><div><span>Maximum</span><b>' . eg_h($maxLabel) . '</b></div><div><span>Duration</span><b>' . $safeDuration . '</b></div></div>';
            echo '<button class="plan-buy" type="button" data-plan-buy data-plan-name="' . $safeName . '" data-plan-min="' . eg_h($min) . '" data-plan-max="' . eg_h($max === null ? '' : $max) . '" data-plan-duration="' . $safeDuration . '" data-plan-rate="' . eg_h($rate) . '">Choose package <span aria-hidden="true">→</span></button></article>';
        }
        break;

    case 'transactions':
        if (!$data) {
            echo '<tr class="transaction-empty"><td colspan="6"><div class="empty-history-icon"></div><b>No transactions yet</b><span>Your account activity will appear here.</span></td></tr>';
            break;
        }
        foreach ($data as $row) {
            if (!is_array($row)) continue;
            $id = $row['id'] ?? '';
            $kind = strtolower((string)($row['type'] ?? 'activity'));
            $status = strtolower((string)($row['status'] ?? 'pending'));
            $status = preg_replace('/\s+/', '_', $status);
            $label = ucwords(str_replace('_', ' ', $status));
            $date = eg_date($row['date'] ?? null, 'd M Y');
            $time = eg_date($row['date'] ?? null, 'H:i');
            $reference = (string)($row['reference'] ?? (strtoupper(substr(preg_replace('/[^a-z0-9]/i', '', $kind), 0, 3)) . '-' . strtoupper(substr((string)$id, 0, 12))));
            echo '<tr><td><span class="transaction-ref">' . eg_h($reference) . '</span></td><td><span class="transaction-date">' . eg_h($date) . '</span><small class="transaction-time">' . eg_h($time) . '</small></td><td><span class="transaction-type">' . eg_h($row['type'] ?? 'Activity') . '</span></td><td class="transaction-amount">' . number_format((float)($row['amount'] ?? 0), 2, '.', ',') . '</td><td>' . eg_h($row['asset'] ?? 'USD') . '</td><td><span class="status-pill status-' . eg_h($status) . '">' . eg_h($label) . '</span></td></tr>';
        }
        break;

    case 'notifications':
        $rows = is_array($data['rows'] ?? null) ? $data['rows'] : $data;
        $userId = (string)($data['userId'] ?? '');
        if (!$rows) {
            echo '<div class="notification-empty"><span class="notification-empty-icon">✓</span><strong>You’re all caught up</strong><p>New account updates will appear here.</p></div>';
            break;
        }
        foreach ($rows as $row) {
            if (!is_array($row)) continue;
            $id = (string)($row['id'] ?? '');
            $read = !empty($row['read_at']);
            $isMine = $userId !== '' && ((string)($row['user_id'] ?? '') === $userId || (!empty($data['isAdmin']) && !empty($row['is_admin_notice']) && empty($row['user_id'])));
            $action = trim((string)($row['action_url'] ?? ''));
            $safeAction = '';
            if ($action !== '') {
                $parts = parse_url($action);
                $sameOrigin = !isset($parts['host']) || strtolower((string)$parts['host']) === strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
                if (is_array($parts) && $sameOrigin && (!isset($parts['scheme']) || in_array(strtolower($parts['scheme']), ['https', 'http'], true))) $safeAction = $action;
            }
            $message = (string)($row['message'] ?? '');
            echo '<article class="notification-item' . ($read ? ' read' : ' unread') . '" data-id="' . eg_h($id) . '" data-notification-id="' . eg_h($id) . '"><div class="eg-notification-row"><h3 class="eg-notification-title">' . eg_h($row['title'] ?? 'Account update') . '</h3><span class="eg-notification-status">' . (!empty($row['is_admin_notice']) && empty($row['user_id']) ? 'Admin notice' : ($read ? 'Read' : 'New')) . '</span></div>';
            if (trim($message) !== '') echo '<p class="eg-notification-message" hidden>' . eg_h($message) . '</p>';
            echo '<div class="eg-notification-footer"><time datetime="' . eg_h($row['created_at'] ?? '') . '">' . eg_h(eg_date($row['created_at'] ?? null, 'd M Y H:i')) . '</time>';
            if (trim($message) !== '') echo '<button type="button" class="eg-notification-link" data-notification-details aria-expanded="false">View details</button>';
            if ($safeAction !== '') echo '<a class="eg-notification-link" href="' . eg_h($safeAction) . '">Open</a>';
            if (!$read && $isMine) echo '<button type="button" class="eg-notification-read" data-read-id="' . eg_h($id) . '">Mark as read</button>';
            echo '</div></article>';
        }
        break;

    case 'investments':
        $now = (int)round(microtime(true) * 1000);
        if (!$data) {
            echo '<div class="active-empty"><div class="active-empty-icon"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div><h3>No active investments</h3><p>When an investment is recorded on your account, its progress and countdown will appear here.</p></div>';
            break;
        }
        foreach ($data as $item) {
            if (!is_array($item)) continue;
            $start = strtotime((string)($item['started_at'] ?? $item['created_at'] ?? '')) ?: time();
            $durationMs = max(1, (float)($item['duration_hours'] ?? 24)) * 3600000;
            $startMs = $start * 1000;
            $done = strtolower((string)($item['status'] ?? '')) === 'completed' || $now >= $startMs + $durationMs;
            $progress = $done ? 100 : max(0, min(100, (($now - $startMs) / $durationMs) * 100));
            $state = $done ? 'finished' : (strtolower((string)($item['status'] ?? '')) === 'pending' ? 'pending' : 'started');
            $id = (string)($item['id'] ?? '');
            $ref = 'INV-' . strtoupper(substr(preg_replace('/[^a-z0-9]/i', '', $id), 0, 12));
            $remaining = max(0, (int)($startMs + $durationMs - $now));
            $hours = intdiv($remaining, 3600000);
            $minutes = intdiv($remaining % 3600000, 60000);
            $seconds = intdiv($remaining % 60000, 1000);
            $countdown = $done ? 'Finished' : ($hours . 'h ' . $minutes . 'm ' . $seconds . 's');
            echo '<article class="active-investment-card" data-start-ms="' . (int)$startMs . '" data-duration-ms="' . (int)$durationMs . '"><div class="active-investment-head"><div><h3>' . eg_h($item['plan_name'] ?? 'Investment Plan') . '</h3><p>Reference: ' . eg_h($ref) . '</p></div><span class="active-status status-' . eg_h($state) . '">' . ($done ? 'FINISHED' : ($state === 'pending' ? 'PENDING' : 'STARTED')) . '</span></div><div class="active-progress-track"><div class="active-progress-fill" data-progress style="width:' . number_format($progress, 2, '.', '') . '%"></div></div><div class="active-progress-meta"><span data-progress-label>' . ($done ? '100% completed' : number_format($progress, 1) . '% elapsed') . '</span><span data-countdown-label>' . ($done ? 'Plan period finished' : ($state === 'pending' ? 'Awaiting approval' : eg_h($countdown . ' remaining'))) . '</span></div><div class="active-metrics"><div><span>INVESTED CAPITAL</span><b>' . eg_money($item['amount'] ?? 0) . '</b></div><div><span>PLAN DURATION</span><b>' . eg_h($item['duration_label'] ?? ((float)($item['duration_hours'] ?? 24) . ' Hours')) . '</b></div><div><span>PROJECTED PROFIT</span><b>' . eg_money($item['projected_profit'] ?? 0) . '</b></div><div><span>TIME STATUS</span><b data-time-status>' . eg_h($countdown) . '</b></div></div><div class="active-completion-note">' . ($done ? 'This investment has reached the end of its plan period. Settlement is handled by the account backend.' : 'Your investment is running. The countdown and progress update automatically until the plan finishes.') . '</div></article>';
        }
        break;

    default:
        http_response_code(400);
        echo 'Unknown render template';
}
