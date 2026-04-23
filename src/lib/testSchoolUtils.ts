/**
 * Utility function to identify test schools
 * A school is considered a test school if its name contains "teste" or "test" (case-insensitive)
 */
export const isTestSchool = (escolaNome: string): boolean => {
  const nome = escolaNome.toLowerCase();
  return nome.includes('teste') || nome.includes('test');
};
