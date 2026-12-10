export interface ErrorDetail {
  field?: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: ErrorDetail[];
  public readonly isOperational = true;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    details: ErrorDetail[] = [],
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(
    message = 'Validation failed',
    details: ErrorDetail[] = [],
    code = 'VALIDATION_ERROR',
  ) {
    super(message, 400, code, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    message = 'Authentication required',
    code = 'UNAUTHORIZED',
    details: ErrorDetail[] = [],
  ) {
    super(message, 401, code, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = 'Access denied',
    code = 'FORBIDDEN',
    details: ErrorDetail[] = [],
  ) {
    super(message, 403, code, details);
  }
}

export class NotFoundError extends AppError {
  constructor(
    message = 'Resource not found',
    code = 'NOT_FOUND',
    details: ErrorDetail[] = [],
  ) {
    super(message, 404, code, details);
  }
}

export class ConflictError extends AppError {
  constructor(
    message = 'Resource conflict',
    code = 'CONFLICT',
    details: ErrorDetail[] = [],
  ) {
    super(message, 409, code, details);
  }
}

export class InternalServerError extends AppError {
  constructor(
    message = 'An unexpected error occurred',
    code = 'INTERNAL_SERVER_ERROR',
    details: ErrorDetail[] = [],
  ) {
    super(message, 500, code, details);
  }
}
