# Project Overview

## Problem statement

Software teams need a structured way to report technical incidents, assign responsibility, track resolution, and manage change approvals.

## Objectives

- Provide role-based authentication and authorization.
- Maintain a complete incident lifecycle.
- Support incident comments and audit history.
- Control change-request review and approval.
- Provide operational dashboard metrics.

## Scope

The backend uses Node.js, Express, MongoDB, Mongoose, JWT, Zod, and Jest/Supertest. The frontend is deferred until backend testing is complete.

## Users

- **Admin:** manages users and roles and oversees operations.
- **Manager:** assigns incidents, oversees work, and reviews change requests.
- **Developer:** reports incidents, works assigned incidents, submits changes, and comments.
