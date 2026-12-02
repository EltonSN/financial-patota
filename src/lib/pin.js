/** Regras do PIN (a validação definitiva é do banco; aqui só evita ida e volta). */
export const PIN_MIN = 4;
export const PIN_MAX = 12;

/** Mantém só dígitos e limita o tamanho (para o onChange dos campos). */
export const cleanPin = (value) => String(value ?? '').replace(/\D/g, '').slice(0, PIN_MAX);

export const isValidPin = (pin) => new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(pin ?? '');

const MESSAGES = {
  invalid_pin: 'PIN incorreto. Confira e tente de novo.',
  invalid_format: `Use de ${PIN_MIN} a ${PIN_MAX} dígitos.`,
  locked: 'Muitas tentativas erradas. Aguarde alguns minutos e tente de novo.',
  wrong_current: 'O PIN atual está incorreto.',
  same_pin: 'O novo PIN precisa ser diferente do atual.',
  wrong_profile: 'Esse PIN não é desse perfil. Confira se escolheu o seu nome.',
  pin_in_use: 'Esse PIN não pode ser usado. Escolha outro.',
  not_available: 'Esse perfil já tem PIN. Se esqueceu, peça um reset ao administrador.',
  admin_session: 'Você está logado na Administração. Saia de lá antes de entrar com PIN.',
  session: 'Não foi possível iniciar a sessão. Tente novamente em instantes.',
  network: 'Não foi possível falar com o servidor. Verifique sua conexão.',
};

export const pinErrorMessage = (code) => MESSAGES[code] ?? MESSAGES.network;
