// Supported audit events

const EVENT_RULES = {

    auth: [

        ['POST', /^\/register$/, 'REGISTER'],

        ['POST', /^\/login$/, 'LOGIN'],

        ['POST', /^\/logout$/, 'LOGOUT'],

        ['POST', /^\/password$/, 'PASSWORD_CHANGE'],

        ['POST', /^\/role$/, 'ROLE_UPDATE'],

        ['GET', /^\/accounts$/, 'ACCOUNT_LIST']

    ],

    users: [

        ['POST', /^\/profile$/, 'PROFILE_UPDATE']

    ],

    recruitment: [

        ['POST', /^\/jobs$/, 'JOB_CREATE'],

        ['PUT', /^\/jobs\/(\d+)$/, 'JOB_UPDATE'],

        ['DELETE', /^\/jobs\/(\d+)$/, 'JOB_CLOSE'],

        ['POST', /^\/jobs\/(\d+)\/apply$/, 'JOB_APPLY'],

        ['GET', /^\/jobs\/(\d+)\/applications$/,
            'APPLICATION_LIST'],

        ['PATCH', /^\/applications\/(\d+)\/status$/,
            'APPLICATION_STATUS_UPDATE'],

        ['GET', /^\/applications\/(\d+)\/documents\/(resume|cover-letter)$/,
            'DOCUMENT_DOWNLOAD']

    ],

    files: [

        ['POST', /^\/resume$/, 'RESUME_UPLOAD'],

        ['GET', /^\/resume\/download$/, 'RESUME_DOWNLOAD'],

        ['DELETE', /^\/resume$/, 'RESUME_DELETE']

    ],

    gateway: [

        ['ANY', /^\/api(?:\/|$)/, 'API_FAILURE']

    ]

};


// Validate allowed events

function isAllowedEvent(service, action) {

    if (!Object.hasOwn(EVENT_RULES, service)) {

        return false;

    }

    return EVENT_RULES[service].some(
        rule => rule[2] === action
    );

}


// Validate numeric identifiers

function safeAuditId(value) {

    if (
        !Number.isSafeInteger(value) ||
        value < 1 ||
        value > 4294967295
    ) {

        return null;

    }

    return value;

}


// Limit simultaneous audit requests

let pendingRequests = 0;

const MAX_PENDING_REQUESTS = 50;


// Send audit event

async function sendAuditEvent(event) {

    if (!process.env.AUDIT_INTERNAL_KEY) {

        console.error('Audit internal key is missing');

        return;

    }

    if (pendingRequests >= MAX_PENDING_REQUESTS) {

        console.error('Audit request limit reached');

        return;

    }

    pendingRequests++;

    try {

        const response = await fetch(
            `http://127.0.0.1:${
                process.env.AUDIT_PORT || 3005
            }/events`,
            {
                method: 'POST',

                headers: {
                    'Content-Type': 'application/json',

                    'x-internal-key':
                        process.env.AUDIT_INTERNAL_KEY
                },

                body: JSON.stringify(event),

                signal: AbortSignal.timeout(3000)
            }
        );

        if (!response.ok) {

            console.error(
                'Audit event rejected:',
                response.status
            );

        }

        } catch (error) {

            console.error(
                'Audit service unavailable:',
                error.message
            );

            console.error(
                'Error code:',
                error.cause?.code || error.code || error.name
            );

            console.error(
                'Audit port:',
                process.env.AUDIT_PORT || 3005
            );

        } finally {

            pendingRequests--;

        }

}


// Automatic audit logging middleware

function auditTrail(service) {

    return (req, res, next) => {

        const rules = EVENT_RULES[service] || [];

        const rule = rules.find(([method, pattern]) => {

            return (
                method === 'ANY' ||
                method === req.method
            ) && pattern.test(req.path);

        });

        if (!rule) {

            return next();

        }

        const match = req.path.match(rule[1]);

        const action = rule[2];

        const requestedTarget = match?.[1]
            ? Number(match[1])
            : null;

        // Record the final HTTP response

        res.once('finish', () => {

            const statusCode = res.statusCode;

            // Gateway logs security-related failures
            // and service errors only

            if (
                service === 'gateway' &&
                ![403, 413, 415, 429].includes(statusCode) &&
                statusCode < 500
            ) {

                return;

            }

            const actorId = safeAuditId(
                req.user?.id ?? req.auditActorId
            );

            const targetId = safeAuditId(
                req.auditTargetId ?? requestedTarget
            );

            void sendAuditEvent({

                service,

                action,

                actor_id: actorId,

                target_id: targetId,

                status_code: statusCode

            });

        });

        next();

    };

}


module.exports = {

    auditTrail,

    isAllowedEvent,

    safeAuditId

};