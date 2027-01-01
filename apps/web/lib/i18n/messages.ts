export const messages = {
  uk: {
    "auth.register.title": "Створити акаунт",
    "auth.register.haveAccount": "Вже маєте акаунт?",
    "auth.register.signIn": "Увійти",
    "auth.password": "Пароль",
    "auth.password.hint": "Мінімум 12 символів",
    "auth.password.tooShort": "Пароль має містити щонайменше 12 символів",
    "auth.register.error": "Помилка реєстрації",
    "auth.register.submit": "Зареєструватися",
  },
  en: {
    "auth.register.title": "Create an account",
    "auth.register.haveAccount": "Already have an account?",
    "auth.register.signIn": "Sign in",
    "auth.password": "Password",
    "auth.password.hint": "At least 12 characters",
    "auth.password.tooShort": "The password must be at least 12 characters long",
    "auth.register.error": "Registration failed",
    "auth.register.submit": "Sign up",
  },
} as const;

export type Locale = keyof typeof messages;
export type MessageKey = keyof (typeof messages)["uk"];
