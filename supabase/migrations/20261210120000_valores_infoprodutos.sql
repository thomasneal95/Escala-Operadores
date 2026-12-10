-- Valores (US$) que o operador pode escolher ao registrar uma venda de
-- infoproduto. Antes ficavam fixos no código; agora o administrador liga,
-- desliga e cria valores na própria tela de Infoprodutos (ex.: cupons novos).
-- Só cria uma tabela nova; não mexe nas vendas existentes.

CREATE TABLE IF NOT EXISTS valores_infoprodutos (
  valor      numeric(10, 2) PRIMARY KEY CHECK (valor > 0),
  ativo      boolean NOT NULL DEFAULT true,
  cupom      boolean NOT NULL DEFAULT false,
  criado_em  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE valores_infoprodutos IS
  'Botões de valor do formulário de infoprodutos. ativo = aparece para o operador; cupom = valor com desconto (etiqueta "cupom").';

ALTER TABLE valores_infoprodutos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Todos logados veem os valores de infoprodutos"
ON valores_infoprodutos FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin cria valores de infoprodutos"
ON valores_infoprodutos FOR INSERT TO authenticated WITH CHECK (is_admin());

CREATE POLICY "Admin altera valores de infoprodutos"
ON valores_infoprodutos FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "Admin exclui valores de infoprodutos"
ON valores_infoprodutos FOR DELETE TO authenticated USING (is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON valores_infoprodutos TO authenticated;
GRANT ALL ON valores_infoprodutos TO service_role;

-- Valores de hoje + o novo cupom de 83,50.
INSERT INTO valores_infoprodutos (valor, cupom) VALUES
  (37, false), (57, false), (67, false), (77.60, true), (83.50, true),
  (97, false), (147, false), (167, false)
ON CONFLICT (valor) DO NOTHING;
