// Catégories, types de service et précisions : lecture admin, modification super admin.
import { API_ENDPOINTS } from '../config/api';
import { fetchAllPaginated, requestJson, request } from './apiClient';

const S = API_ENDPOINTS.SERVICES;

const send = (url, method, body) =>
  requestJson(url, { method, body: JSON.stringify(body) });

const categoryAdminService = {
  listCategories: () => fetchAllPaginated(S.ADMIN_CATEGORIES),
  getCategory: (id) => requestJson(S.ADMIN_CATEGORY_DETAIL(id)),
  createCategory: (payload) => send(S.ADMIN_CATEGORIES, 'POST', payload),
  updateCategory: (id, payload) => send(S.ADMIN_CATEGORY_DETAIL(id), 'PATCH', payload),
  deleteCategory: (id) => request(S.ADMIN_CATEGORY_DETAIL(id), { method: 'DELETE' }),

  createType: (payload) => send(S.ADMIN_SUBCATEGORIES, 'POST', payload),
  updateType: (id, payload) => send(S.ADMIN_SUBCATEGORY_DETAIL(id), 'PATCH', payload),
  deleteType: (id) => request(S.ADMIN_SUBCATEGORY_DETAIL(id), { method: 'DELETE' }),

  createChamp: (payload) => send(S.ADMIN_CHAMPS, 'POST', payload),
  updateChamp: (id, payload) => send(S.ADMIN_CHAMP_DETAIL(id), 'PATCH', payload),
  deleteChamp: (id) => request(S.ADMIN_CHAMP_DETAIL(id), { method: 'DELETE' }),

  reorder: (type, ids) => send(S.ADMIN_CATEGORY_REORDER, 'POST', { type, ids }),
};

export default categoryAdminService;
