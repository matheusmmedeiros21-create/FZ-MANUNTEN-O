export interface User {
  id: string;
  username: string;
  name: string;
  role: "admin" | "coordenador" | "tecnico";
  password: string;
}

export const USERS: User[] = [
  { id: "1", username: "admin", name: "Administrador", role: "admin", password: "fuza123" },
  { id: "2", username: "coord", name: "Coordenador", role: "coordenador", password: "fuza456" },
  { id: "3", username: "tecnico", name: "Técnico", role: "tecnico", password: "fuza789" },
];

export function getUserById(id: string): User | undefined {
  return USERS.find((u) => u.id === id);
}
