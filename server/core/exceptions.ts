export class KletakError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
  }
}

export class StokTidakCukupError extends KletakError {
  constructor(message: string) {
    super(message, 409);
  }
}

export class TransisiStatusTidakValidError extends KletakError {
  constructor(message: string) {
    super(message, 409);
  }
}

export class TidakBerhakError extends KletakError {
  constructor(message = 'Anda tidak memiliki izin untuk mengakses fitur ini.') {
    super(message, 403);
  }
}

export class AutentikasiError extends KletakError {
  constructor(message = 'Sesi tidak valid atau telah berakhir. Silakan login kembali.') {
    super(message, 401);
  }
}

export class ValidasiError extends KletakError {
  constructor(message: string) {
    super(message, 400);
  }
}

export class DataTidakDitemukanError extends KletakError {
  constructor(message: string) {
    super(message, 404);
  }
}

export class JurnalTidakSeimbangError extends KletakError {
  constructor(message: string) {
    super(message, 422);
  }
}
