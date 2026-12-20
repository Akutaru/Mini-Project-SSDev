// Audit dashboard configuration

let auditUserNames = new Map();

let auditLogs = [];

let auditCurrentPage = 1;

const AUDIT_PAGE_SIZE = 10;


// Retrieve actor name

function getAuditActorName(actorId) {

    if (actorId === null || actorId === undefined) {

        return 'Unknown';

    }

    return auditUserNames.get(Number(actorId))
        || 'Unavailable User #' + actorId;

}

// Display affected resource

function getAuditTargetName(log) {

    if (log.target_id === null ||
        log.target_id === undefined) {

        return '—';

    }

    switch (log.action) {

        case 'ROLE_UPDATE':

            return auditUserNames.get(Number(log.target_id))
                || 'User #' + log.target_id;


        case 'JOB_CREATE':
        case 'JOB_UPDATE':
        case 'JOB_CLOSE':
        case 'JOB_APPLY':
        case 'APPLICATION_LIST':

            return 'Job #' + log.target_id;


        case 'APPLICATION_STATUS_UPDATE':
        case 'DOCUMENT_DOWNLOAD':

            return 'Application #' + log.target_id;


        default:

            return 'Resource #' + log.target_id;

    }

}


// Display current page

function renderAuditPage() {

    const container =
        document.getElementById('auditLogList');

    container.replaceChildren();

    const totalPages = Math.max(
        1,
        Math.ceil(auditLogs.length / AUDIT_PAGE_SIZE)
    );

    auditCurrentPage = Math.min(
        auditCurrentPage,
        totalPages
    );

    const startIndex =
        (auditCurrentPage - 1) * AUDIT_PAGE_SIZE;

    const endIndex = startIndex + AUDIT_PAGE_SIZE;

    const currentLogs = auditLogs.slice(
        startIndex,
        endIndex
    );


    // Empty audit history

    if (currentLogs.length === 0) {

        const row = document.createElement('tr');
        const cell = document.createElement('td');

        cell.colSpan = 6;
        cell.textContent = 'No audit events recorded yet.';

        row.appendChild(cell);
        container.appendChild(row);

    }


    // Display audit records

    currentLogs.forEach(log => {

        const row = document.createElement('tr');

        function createCell(value) {

            const cell = document.createElement('td');

            cell.textContent = value;

            return cell;

        }

        const statusCode = Number(log.status_code);

        row.append(

            createCell(
                new Date(log.created_at).toLocaleString()
            ),

            createCell(log.service),

            createCell(log.action),

            createCell(
                getAuditActorName(log.actor_id)
            ),

            createCell(getAuditTargetName(log))

        );


        // Status badge

        const statusCell = document.createElement('td');

        const badge = document.createElement('span');

        badge.className = 'audit-status';

        if (statusCode >= 200 && statusCode < 300) {

            badge.classList.add('status-success');

            badge.textContent =
                statusCode + ' Success';

        } else if (statusCode === 403) {

            badge.classList.add('status-danger');

            badge.textContent =
                statusCode + ' Denied';

        } else {

            badge.classList.add('status-warning');

            badge.textContent =
                statusCode + ' Response';

        }

        statusCell.appendChild(badge);

        row.appendChild(statusCell);

        container.appendChild(row);

    });


    // Pagination

    document.getElementById('auditPageInfo').textContent =
        `Page ${auditCurrentPage} of ${totalPages}`;

    document.getElementById('previousAuditBtn').disabled =
        auditCurrentPage === 1;

    document.getElementById('nextAuditBtn').disabled =
        auditCurrentPage === totalPages;

    document.getElementById('auditRecordInfo').textContent =
        auditLogs.length === 0

            ? 'Showing 0 records'

            : `Showing ${startIndex + 1}–${
                Math.min(endIndex, auditLogs.length)
              } of ${auditLogs.length} records`;

}


// Load audit statistics and events

async function loadAuditLogs() {

    const message =
        document.getElementById('auditMessage');

    const refreshButton =
        document.getElementById('refreshAuditBtn');

    refreshButton.disabled = true;

    refreshButton.textContent = 'Loading...';

    message.textContent = '';

    try {

        const [summary, logs] = await Promise.all([

            apiRequest('/api/audit/summary'),

            apiRequest('/api/audit/events')

        ]);


        // Update statistics

        document.getElementById('totalEvents').textContent =
            Number(summary.total_events);

        document.getElementById('successfulEvents').textContent =
            Number(summary.successful_events);

        document.getElementById('failedLogins').textContent =
            Number(summary.failed_logins);

        document.getElementById('accessDenied').textContent =
            Number(summary.access_denied);


        // Store logs

        auditLogs = logs;

        auditCurrentPage = 1;

        renderAuditPage();

        message.textContent = 'Audit logs updated';

        message.className = 'success-message';

    } catch (error) {

        message.textContent = error.message;

        message.className = 'error-message';

    } finally {

        refreshButton.disabled = false;

        refreshButton.textContent = 'Refresh Logs';

    }

}


// Previous page

document.getElementById('previousAuditBtn')
    .addEventListener('click', () => {

        if (auditCurrentPage > 1) {

            auditCurrentPage--;

            renderAuditPage();

        }

    });


// Next page

document.getElementById('nextAuditBtn')
    .addEventListener('click', () => {

        const totalPages = Math.ceil(
            auditLogs.length / AUDIT_PAGE_SIZE
        );

        if (auditCurrentPage < totalPages) {

            auditCurrentPage++;

            renderAuditPage();

        }

    });


// Refresh audit logs and user names

document.getElementById('refreshAuditBtn')
    .addEventListener('click', async () => {

        const button =
            document.getElementById('refreshAuditBtn');

        button.disabled = true;

        try {

            await loadUsers();

            await loadAuditLogs();

        } finally {

            button.disabled = false;

        }

    });