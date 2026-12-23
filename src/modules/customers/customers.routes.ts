import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  addressIdParamSchema,
  addressSchema,
  adminUpdateCustomerSchema,
  idParamSchema,
  listCustomersQuerySchema,
  updateAddressSchema,
  updateProfileSchema,
} from './customers.schemas';
import { customersService } from './customers.service';

export const customersRouter = Router();

customersRouter.use(authenticate);

customersRouter.get(
  '/me',
  authorize('customers:read_self'),
  asyncHandler(async (req, res) => {
    const profile = await customersService.getProfile(req.user!.id);
    res.status(200).json({ customer: profile });
  }),
);

customersRouter.patch(
  '/me',
  authorize('customers:update_self'),
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const profile = await customersService.updateProfile(req.user!.id, req.body);
    res.status(200).json({ customer: profile });
  }),
);

customersRouter.get(
  '/me/addresses',
  authorize('customers:read_self'),
  asyncHandler(async (req, res) => {
    const addresses = await customersService.listAddresses(req.user!.id);
    res.status(200).json({ items: addresses });
  }),
);

customersRouter.post(
  '/me/addresses',
  authorize('customers:update_self'),
  validate({ body: addressSchema }),
  asyncHandler(async (req, res) => {
    const address = await customersService.createAddress(req.user!.id, req.body);
    res.status(201).json({ address });
  }),
);

customersRouter.patch(
  '/me/addresses/:addressId',
  authorize('customers:update_self'),
  validate({ params: addressIdParamSchema, body: updateAddressSchema }),
  asyncHandler(async (req, res) => {
    const address = await customersService.updateAddress(
      req.user!.id,
      req.params.addressId as string,
      req.body,
    );
    res.status(200).json({ address });
  }),
);

customersRouter.delete(
  '/me/addresses/:addressId',
  authorize('customers:update_self'),
  validate({ params: addressIdParamSchema }),
  asyncHandler(async (req, res) => {
    await customersService.deleteAddress(req.user!.id, req.params.addressId as string);
    res.status(204).send();
  }),
);

customersRouter.get(
  '/',
  authorize('customers:read_all'),
  validate({ query: listCustomersQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await customersService.listAll(req.query as never);
    res.status(200).json(result);
  }),
);

customersRouter.get(
  '/:id',
  authorize('customers:read_all'),
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const customer = await customersService.getById(req.params.id as string);
    res.status(200).json({ customer });
  }),
);

customersRouter.patch(
  '/:id',
  authorize('customers:manage'),
  validate({ params: idParamSchema, body: adminUpdateCustomerSchema }),
  asyncHandler(async (req, res) => {
    const customer = await customersService.adminUpdate(req.params.id as string, req.user!.id, req.body);
    res.status(200).json({ customer });
  }),
);
