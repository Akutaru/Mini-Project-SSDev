#!/bin/bash

(
    set -eu

    # Validate generated hexadecimal passwords

    for password in \
        "$DB_PASSWORD" \
        "$AUTH_DB_PASSWORD" \
        "$USER_DB_PASSWORD" \
        "$AUDIT_DB_PASSWORD"
    do
        if ! [[ "$password" =~ ^[a-fA-F0-9]{64}$ ]]; then
            echo "Invalid database password format"
            exit 1
        fi
    done

    echo "Creating GetJOBS database service accounts..."

    MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql \
        --protocol=socket \
        --user=root <<SQL

CREATE USER IF NOT EXISTS 'getjobs_app'@'%'
IDENTIFIED BY '${DB_PASSWORD}';

CREATE USER IF NOT EXISTS 'getjobs_auth'@'%'
IDENTIFIED BY '${AUTH_DB_PASSWORD}';

CREATE USER IF NOT EXISTS 'getjobs_user'@'%'
IDENTIFIED BY '${USER_DB_PASSWORD}';

CREATE USER IF NOT EXISTS 'getjobs_audit'@'%'
IDENTIFIED BY '${AUDIT_DB_PASSWORD}';

GRANT SELECT, INSERT, UPDATE
ON getjobs_db.jobs
TO 'getjobs_app'@'%';

GRANT SELECT, INSERT, UPDATE
ON getjobs_db.applications
TO 'getjobs_app'@'%';

GRANT SELECT, INSERT
ON getjobs_auth_db.users
TO 'getjobs_auth'@'%';

GRANT UPDATE (password_hash, role)
ON getjobs_auth_db.users
TO 'getjobs_auth'@'%';

GRANT SELECT, INSERT, DELETE
ON getjobs_auth_db.sessions
TO 'getjobs_auth'@'%';

GRANT SELECT, INSERT, UPDATE
ON getjobs_user_db.profiles
TO 'getjobs_user'@'%';

GRANT SELECT, INSERT
ON getjobs_audit_db.audit_logs
TO 'getjobs_audit'@'%';

SQL

    echo "GetJOBS database service accounts created successfully."

)