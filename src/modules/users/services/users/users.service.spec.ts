import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { compare } from 'bcryptjs';
jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('nuevo-hash'),
  compare: jest.fn().mockResolvedValue(true),
}));
import { UsersService } from './users.service';
import { AuthSession } from '@database/entities/auth-session.entity';

describe('UsersService', () => {
  const repo = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  };
  const authSessions = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
  const dataSource = {
    getRepository: () => repo,
    transaction: jest.fn(
      async (callback: (manager: unknown) => Promise<unknown>) =>
        callback({
          getRepository: (entity: unknown) =>
            entity === AuthSession ? authSessions : repo,
        }),
    ),
  };
  const service = new UsersService(dataSource as never);
  const originalBootstrapEmail = process.env.BOOTSTRAP_USER_EMAIL;
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.BOOTSTRAP_USER_EMAIL = 'demo@example.com';
  });
  afterAll(() => {
    if (originalBootstrapEmail === undefined) {
      delete process.env.BOOTSTRAP_USER_EMAIL;
    } else {
      process.env.BOOTSTRAP_USER_EMAIL = originalBootstrapEmail;
    }
  });

  it('expone el rol solo en el listado administrativo', async () => {
    repo.find.mockResolvedValue([
      {
        id: 'admin',
        name: 'Admin',
        email: 'admin@test.com',
        isActive: true,
        isAdmin: true,
      },
    ]);
    const list = await service.findAll();
    expect(list[0]).toMatchObject({ isAdmin: true });
    expect(list[0]).not.toHaveProperty('passwordHash');
    repo.findOneBy.mockResolvedValue({
      id: 'admin',
      name: 'Admin',
      email: 'admin@test.com',
      isActive: true,
      isAdmin: true,
    });
    expect(await service.findOne('admin')).not.toHaveProperty('isAdmin');
  });

  it('returns users without exposing the password hash', async () => {
    repo.find.mockResolvedValue([
      {
        id: 'u1',
        name: 'Demo',
        email: 'demo@example.com',
        passwordHash: 'secret',
        isActive: true,
        isAdmin: false,
      },
    ]);
    expect(await service.findAll()).toEqual([
      {
        id: 'u1',
        name: 'Demo',
        email: 'demo@example.com',
        isActive: true,
        isAdmin: false,
        createdAt: undefined,
        updatedAt: undefined,
      },
    ]);
  });
  it('throws 404 for an unknown user', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
  it('does not accidentally alter password when updating name', async () => {
    const user = {
      id: 'u1',
      name: 'Before',
      email: 'demo@example.com',
      passwordHash: 'existing',
      isActive: true,
    };
    repo.findOneBy.mockResolvedValue(user);
    repo.save.mockImplementation((value: unknown) => Promise.resolve(value));
    const result = await service.update('u1', { name: 'After' });
    expect(result.name).toBe('After');
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ passwordHash: 'existing' }),
    );
    expect(result).not.toHaveProperty('passwordHash');
    expect(authSessions.update).not.toHaveBeenCalled();
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('prevents deleting the bootstrap user', async () => {
    repo.findOneBy.mockResolvedValue({
      id: 'bootstrap',
      email: 'demo@example.com',
    });

    await expect(service.delete('bootstrap')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('allows deleting a non-bootstrap user', async () => {
    repo.findOneBy.mockResolvedValue({
      id: 'u1',
      email: 'other@example.com',
    });
    repo.delete.mockResolvedValue({ affected: 1 });

    await expect(service.delete('u1')).resolves.toBeUndefined();
    expect(repo.delete).toHaveBeenCalledWith('u1');
  });
});

describe('UsersService - errores y validaciones adicionales', () => {
  type SessionUpdateCriteria = {
    userId: string;
    revokedAt: unknown;
  };
  type SessionUpdateValues = { revokedAt: Date };
  let latestSessionUpdate:
    | { criteria: SessionUpdateCriteria; values: SessionUpdateValues }
    | undefined;
  const repository = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
    save: jest.fn((value: Record<string, unknown>) => Promise.resolve(value)),
    create: jest.fn((value: Record<string, unknown>) => value),
    delete: jest.fn(),
  };
  const authSessions = {
    update: jest.fn(
      (criteria: SessionUpdateCriteria, values: SessionUpdateValues) => {
        latestSessionUpdate = { criteria, values };
        return Promise.resolve({ affected: 1 });
      },
    ),
  };
  const dataSource = {
    getRepository: () => repository,
    transaction: jest.fn(
      async (callback: (manager: unknown) => Promise<unknown>) =>
        callback({
          getRepository: (entity: unknown) =>
            entity === AuthSession ? authSessions : repository,
        }),
    ),
  };
  const service = new UsersService(dataSource as never);
  const user = {
    id: 'other-user',
    name: 'Ejemplo',
    email: 'ejemplo@example.com',
    passwordHash: 'hash-original',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-02'),
  };
  beforeEach(() => {
    jest.clearAllMocks();
    latestSessionUpdate = undefined;
    repository.findOneBy.mockResolvedValue({ ...user });
    repository.existsBy.mockResolvedValue(false);
    repository.save.mockImplementation((value) =>
      Promise.resolve({ ...user, ...value }),
    );
  });

  it('encuentra y sanitiza usuario existente', async () => {
    const result = await service.findOne('other-user');
    expect(result.email).toBe(user.email);
    expect(result).not.toHaveProperty('passwordHash');
  });
  it('rechaza email duplicado antes de crear', async () => {
    repository.existsBy.mockResolvedValue(true);
    await expect(
      service.create({
        name: 'A',
        email: 'A@EXAMPLE.COM',
        password: 'password-valid-12',
      }),
    ).rejects.toHaveProperty('status', 409);
    expect(repository.existsBy).toHaveBeenCalledWith({
      email: 'a@example.com',
    });
  });
  it('crea un usuario normalizando email y evitando exponer hash', async () => {
    const dto = {
      name: '  Prueba ',
      email: ' TEST@EXAMPLE.COM ',
      password: 'correct-password-12',
    };
    const result = await service.create(dto);
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Prueba', email: 'test@example.com' }),
    );
    const created = repository.create.mock.calls[0]?.[0];
    expect(typeof created?.passwordHash).toBe('string');
    expect(result).not.toHaveProperty('passwordHash');
  });
  it('convierte violación de unicidad de PostgreSQL en 409 al crear', async () => {
    repository.save.mockRejectedValue({ code: '23505' });
    await expect(
      service.create({
        name: 'Prueba',
        email: 'x@example.com',
        password: 'correct-password-12',
      }),
    ).rejects.toHaveProperty('status', 409);
  });
  it('propaga errores no relacionados a unicidad', async () => {
    repository.save.mockRejectedValue(new Error('Sin conexión'));
    await expect(
      service.create({
        name: 'Prueba',
        email: 'x@example.com',
        password: 'correct-password-12',
      }),
    ).rejects.toThrow('Sin conexión');
  });
  it('rechaza actualizar usuario inexistente', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(
      service.update('missing', { name: 'Cambio' }),
    ).rejects.toHaveProperty('status', 404);
  });
  it('normaliza email y actualiza contraseña', async () => {
    await service.update(user.id, {
      email: ' NEW@EXAMPLE.COM ',
      password: 'different-password-12',
      currentPassword: 'clave-vieja-de-prueba',
    });
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'new@example.com' }),
    );
    const saved = repository.save.mock.calls[0]?.[0];
    expect(typeof saved?.passwordHash).toBe('string');
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    const update = latestSessionUpdate;
    if (!update) throw new Error('Auth sessions were not revoked');
    expect(update.criteria.userId).toBe(user.id);
    expect(update.criteria.revokedAt).toBeDefined();
    expect(update.values.revokedAt).toBeInstanceOf(Date);
  });
  it('convierte colisión de email en error 409 al actualizar', async () => {
    repository.save.mockRejectedValue({ code: '23505' });
    await expect(
      service.update(user.id, { email: 'other@example.com' }),
    ).rejects.toHaveProperty('status', 409);
  });
  it('propaga otros fallos al actualizar', async () => {
    repository.save.mockRejectedValue(new Error('No disponible'));
    await expect(service.update(user.id, { name: 'Nuevo' })).rejects.toThrow(
      'No disponible',
    );
    expect(authSessions.update).not.toHaveBeenCalled();
  });

  it('no revoca sesiones si falla el guardado de la nueva contraseña', async () => {
    repository.save.mockRejectedValue(new Error('Fallo de escritura'));
    await expect(
      service.update(user.id, {
        password: 'different-password-12',
        currentPassword: 'clave-vieja-de-prueba',
      }),
    ).rejects.toThrow('Fallo de escritura');
    expect(authSessions.update).not.toHaveBeenCalled();
  });

  it('propaga el error de revocación para permitir revertir la transacción', async () => {
    authSessions.update.mockRejectedValue(
      new Error('No se pudieron revocar sesiones'),
    );
    await expect(
      service.update(user.id, {
        password: 'different-password-12',
        currentPassword: 'clave-vieja-de-prueba',
      }),
    ).rejects.toThrow('No se pudieron revocar sesiones');
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
  });
  it('rechaza eliminar usuario inexistente', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.delete('missing')).rejects.toHaveProperty(
      'status',
      404,
    );
  });
  it('rechaza eliminar si la fila desapareció', async () => {
    repository.delete.mockResolvedValue({ affected: 0 });
    await expect(service.delete(user.id)).rejects.toHaveProperty('status', 404);
  });
});

describe('UsersService - contraseña actual y desactivación', () => {
  const user = {
    id: 'owner',
    name: 'Demo',
    email: 'owner@example.com',
    passwordHash: 'hash',
    isActive: true,
    isAdmin: false,
  };
  const users = {
    findOneBy: jest.fn(),
    save: jest.fn(),
  };
  const sessions = { update: jest.fn() };
  const source = {
    getRepository: jest.fn((entity: unknown) =>
      entity === AuthSession ? sessions : users,
    ),
    transaction: jest.fn(
      async (callback: (manager: unknown) => Promise<unknown>) =>
        callback({
          getRepository: (entity: unknown) =>
            entity === AuthSession ? sessions : users,
        }),
    ),
  };
  const service = new UsersService(source as never);
  beforeEach(() => {
    jest.clearAllMocks();
    users.findOneBy.mockResolvedValue({ ...user });
    users.save.mockImplementation((value: unknown) => Promise.resolve(value));
    sessions.update.mockResolvedValue({ affected: 1 });
    (compare as jest.Mock).mockResolvedValue(true);
  });
  it('rechaza contraseña actual errónea y no guarda cambios', async () => {
    (compare as jest.Mock).mockResolvedValue(false);
    await expect(
      service.update('owner', {
        password: 'nueva-clave-segura',
        currentPassword: 'incorrecta',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(users.save).not.toHaveBeenCalled();
    expect(sessions.update).not.toHaveBeenCalled();
  });
  it('desactiva usuario y revoca sesiones en transacción', async () => {
    const result = await service.setActive('admin', 'owner', false);
    expect(result.isActive).toBe(false);
    expect(source.transaction).toHaveBeenCalledTimes(1);
    expect(sessions.update).toHaveBeenCalledTimes(1);
  });
  it('prohíbe auto desactivación, desactivar administrador o usuario inexistente', async () => {
    await expect(
      service.setActive('owner', 'owner', false),
    ).rejects.toBeInstanceOf(ForbiddenException);
    users.findOneBy.mockResolvedValueOnce({ ...user, isAdmin: true });
    await expect(
      service.setActive('admin', 'owner', false),
    ).rejects.toBeInstanceOf(ForbiddenException);
    users.findOneBy.mockResolvedValueOnce(null);
    await expect(
      service.setActive('admin', 'other', false),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('activar usuario o estado sin cambios no revoca sesiones', async () => {
    await service.setActive('admin', 'owner', true);
    expect(users.save).not.toHaveBeenCalled();
    await service.setActive('admin', 'owner', false);
    users.findOneBy.mockResolvedValueOnce({ ...user, isActive: false });
    await service.setActive('admin', 'owner', true);
    expect(users.save).toHaveBeenCalledTimes(2);
  });
});
