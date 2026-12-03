import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const repo = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  };
  const service = new UsersService({ getRepository: () => repo } as never);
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

  it('returns users without exposing the password hash', async () => {
    repo.find.mockResolvedValue([
      {
        id: 'u1',
        name: 'Demo',
        email: 'demo@example.com',
        passwordHash: 'secret',
        isActive: true,
      },
    ]);
    expect(await service.findAll()).toEqual([
      {
        id: 'u1',
        name: 'Demo',
        email: 'demo@example.com',
        isActive: true,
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
