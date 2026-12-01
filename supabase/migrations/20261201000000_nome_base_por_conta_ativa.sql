-- ============================================================================
-- Nome na base: único só entre as contas ativas
-- ----------------------------------------------------------------------------
-- Quem sai e volta com uma conta nova precisa usar o mesmo nome da base de
-- vendas nas duas contas. A conta antiga (desativada) fica com o nome para
-- as vendas até a data de saída; a nova recebe as vendas depois disso. O
-- fechamento escolhe a conta pela data de cada venda.
--
-- Entre contas ativas o nome continua único. O índice novo é menos restrito
-- que o antigo, então é seguro sobre os dados existentes.
-- ============================================================================

BEGIN;

DROP INDEX IF EXISTS uq_colaborador_nome_base;

CREATE UNIQUE INDEX uq_colaborador_nome_base
  ON colaboradores (lower(btrim(nome_base)))
  WHERE nome_base IS NOT NULL AND ativo;

COMMENT ON COLUMN colaboradores.nome_base IS
  'Nome do operador exatamente como aparece na coluna Operador da base de vendas (Excel). Usado para ligar cada FTD ao colaborador. Único entre as contas ativas; uma conta desativada pode repetir o nome da conta nova da mesma pessoa (o fechamento escolhe a conta pela data da venda).';

COMMIT;
