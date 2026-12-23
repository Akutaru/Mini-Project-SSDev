// Configurable microservice network addresses

const network = {

    bindHost:
        process.env.BIND_HOST || '127.0.0.1',

    auth:
        `http://${process.env.AUTH_HOST || '127.0.0.1'}:${
            process.env.AUTH_PORT || 3001
        }`,

    users:
        `http://${process.env.USER_HOST || '127.0.0.1'}:${
            process.env.USER_PORT || 3002
        }`,

    recruitment:
        `http://${process.env.RECRUITMENT_HOST || '127.0.0.1'}:${
            process.env.RECRUITMENT_PORT || 3003
        }`,

    files:
        `http://${process.env.FILE_HOST || '127.0.0.1'}:${
            process.env.FILE_PORT || 3004
        }`,

    audit:
        `http://${process.env.AUDIT_HOST || '127.0.0.1'}:${
            process.env.AUDIT_PORT || 3005
        }`

};

module.exports = network;