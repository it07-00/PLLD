export function deleteCompanyAfterConfirmation(company, remove, confirmAction = message => window.confirm(message)) {
  if (!company?.key || !company.count) return null
  if (!confirmAction(`Chuyển ${company.count} hồ sơ kiểm tra của công ty "${company.name}" vào thùng rác chung?`)) return null
  return remove(company.key)
}
