# Система ролей и прав доступа

## Обзор

Платформа использует двухуровневую систему ролей:
- **Роли компании (org)** — определяют доступ внутри организации
- **Роли платформы (platform)** — определяют доступ к админ-панели

## Роли компании

| Роль | Код | Описание |
|------|-----|----------|
| **Founder** | `founder` | Полный доступ к своей компании. Регистрация, подача заявки на модерацию, выбор тарифа, просмотр отчётов, назначение/удаление CEO, кастомные роли. |
| **CEO** | `ceo` | Оперативное управление. Подтверждение приёма/увольнения, самостоятельное добавление HR и Admin, просмотр сотрудников и эффективности. |
| **HR** | `hr` | Приём/увольнение, перемещение по отделам, смена должности. Все действия требуют подтверждения CEO (или Founder, если CEO нет). |
| **Admin** | `admin` | Создание кастомных ролей, настройка уровней доступа, перемещение сотрудников, смена должности. НЕ может менять тариф, удалять компанию или назначать CEO. |
| **Recruiter** | `recruiter` | Управление вакансиями и кандидатами. |
| **Hiring Manager** | `hiring_manager` | Управление наймом и интервью. |
| **Accountant** | `accountant` | Финансовый учёт, просмотр зарплат. |
| **SysAdmin** | `sysadmin` | Техническая поддержка и настройки. |
| **Team Lead** | `team_lead` | Управление командой и задачами. |
| **Project Manager** | `project_manager` | Управление проектами. |
| **Developer** | `developer` | Работа с задачами и досками. |
| **Member** | `member` | Базовый доступ. |

## Роли платформы

| Роль | Код | Описание |
|------|-----|----------|
| **SuperAdmin** | `superadmin` | Полный доступ. Каждое действие требует повторного ввода пароля. |
| **Тех. поддержка** | `tech_support` | Работа с тикетами, логами, базовыми настройками пользователей. |
| **Модератор** | `moderator` | Проверка заявок на создание/изменение компаний. Статусы: подтвердить / отправить на доработку / отказать. |
| **Бухгалтерия** | `accounting` | Просмотр финансов компаний, управление оплатами, скидки, отчёты по выручке. Только чтение. |
| **Маркетинг** | `marketing` | Редактирование публичного контента. Без доступа к данным компаний и пользователей. |

## Workflow подтверждения

```
Действие HR/Admin → Есть CEO? → Да: подтверждение CEO → Выполнение
                                → Нет: подтверждение Founder → Выполнение
```

### Типы действий, требующих подтверждения:
- `hire` — приём на работу
- `fire` — увольнение
- `move_department` — перемещение по отделам
- `change_position` — смена должности
- `change_role` — смена роли

## Архитектура

### Backend (Python/FastAPI)

#### Модели БД
- `Role` — определение роли (id, name, scope, permissions: JSON, is_custom, company_id)
- `UserRole` — привязка пользователя к роли в организации (user_id, role_id, company_id, assigned_by)
- `ActionApproval` — запрос на подтверждение (action_type, target_id, requester_id, approver_role, status, comment)

#### Декоратор прав
```python
from app.core.permissions import require_permission

@router.get("/protected")
async def protected_endpoint(
    user = Depends(require_permission('org.manage'))
):
    ...
```

#### Middleware
- Логирование всех попыток доступа к защищённым ресурсам через `audit_access_attempt()`

#### SuperAdmin подтверждение
- Эндпоинт `/auth/confirm-action` для повторной проверки пароля
- Каждое действие SuperAdmin требует пароль

### Frontend (TypeScript/React)

#### Хук проверки прав
```tsx
import { usePermission } from '@/hooks/usePermission'

function MyComponent() {
  const canManage = usePermission('org.manage')
  if (!canManage) return <AccessDenied />
  return <ManagementPanel />
}
```

#### Динамическое меню
Навигация фильтруется по ролям через `filterNavByRole()` в `config/navigation.ts`.

#### Модальные окна
- `ApprovalModal` — одобрение/отклонение действий
- `ApprovalStatusBadge` — визуальное отображение статусов (pending/approved/rejected)
- `PasswordConfirmModal` — повторный ввод пароля SuperAdmin

## Permissions (полный список)

Все permissions организованы по категориям (prefix до точки):

- `org.*` — организация
- `project.*` — проекты
- `team.*` — команды
- `task.*` — задачи
- `user.*` — пользователи
- `hr.*` — кадры
- `report.*` — отчёты
- `audit.*` — аудит
- `approval.*` — согласования
- `settings.*` — настройки
- `role.*` — управление ролями

Полный список codenames см. в `backend/permissions.yaml` и `backend/app/core/permissions.py`.

## Назначение ролей

| Кто назначает | Какие роли может назначить |
|---|---|
| Founder | Все роли включая CEO |
| CEO | HR, Admin |
| Admin | Кастомные роли (не CEO, не Founder) |

## Безопасность

1. Все проверки прав выполняются на бэкенде через `require_permission()` и `require_platform_role()`
2. Фронтенд хуки (`usePermission`) используются только для UI — они не заменяют серверную проверку
3. SuperAdmin действия требуют повторного ввода пароля через `/auth/confirm-action`
4. Все попытки доступа логируются в audit log
