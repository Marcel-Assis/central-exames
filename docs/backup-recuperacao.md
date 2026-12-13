# Continuidade e recuperação — Lote 17C

Status: procedimento proposto e verificador local implementado; nenhuma cópia real criada, nenhuma restauração realizada, nenhuma promessa de disponibilidade. O controlador aprova responsáveis, frequência, prazo de retenção e orçamento.

## Estratégia de backup
1. Banco: verificar plano, disponibilidade e janela real de backups no painel Supabase; produzir cópia lógica conforme procedimento oficial, incluindo esquemas privados, permissões, roles, migrações e identidades Auth relevantes. Não usar o papel limitado da API para dump administrativo. Restaurar em ambiente isolado, nunca sobre o banco ativo.
2. Storage: backup do banco inclui metadados, não os bytes dos PDFs. Exportar separadamente via API Storage autenticada, sem usar SQL para copiar ou excluir objetos. Preservar versões anteriormente publicadas, inclusive retiradas, até política de retenção aprovada.
3. Chaves: preservar CPF lookup e encryption, versões de chave, offline e resumable em cofre separado, com acesso restrito, procedimento de recuperação e cópias cifradas. Não incluir segredos no Git, logs, manifestos ou backup público. Reavaliar credenciais de conexão e administrativas após incidente.
4. Fila offline: ainda não sincronizada não está protegida por backup do servidor. Preservar navegador e arquivo original, reconciliar antes de limpar perfil/dispositivo ou revogar funcionário. Temporários não são backup.
5. Proposta inicial para validação da clínica: RPO 24h, RTO 4h; cópia diária em volume cifrado e segunda cópia independente sob controle de acesso. Não são garantias; medir no ensaio e ajustar frequência/custo/retention. Não contratar infraestrutura sem aprovação.

## Roteiro de cópia consistente (administrador autorizado)
- Suspender alterações de publicação, retirada, exclusão e cadastro no período de captura; reconciliar operações inconclusivas e registrar ponto de corte. Não presumir snapshot atômico entre serviços.
- Rodar scripts/report-reconciliation.sql. Divergências devem ser investigadas, não apagadas automaticamente. Metadados de Storage não demonstram integridade física.
- Gerar dump conforme guia oficial Supabase e exportar o JSON de scripts/report-backup-manifest.sql a partir do mesmo ponto de corte, em volume cifrado privado fora do Git. Manifesto contém identificadores internos e hashes; é confidencial.
- Estrutura: raiz absoluta 0700, manifest.json 0600, objects/<clinica>/<exame>/<laudo>.pdf; diretórios 0700, arquivos 0600, proprietário do operador. Exportar bytes originais correspondentes por API confiável; guardar manifesto e dump com proteção contra adulteração e cópia independente. Nunca usar caminhos fornecidos por usuário. Nenhum exportador automático foi incluído neste lote.
- Executar npm run backup:verify -- /caminho/absoluto/backup. Verifica todos os objetos no manifesto por streaming SHA-256 e tamanho, sem imprimir nomes/IDs. Qualquer divergência ou manifesto vazio retorna falha no CLI; resultado não prova completude do manifesto, autenticação do manifesto, presença de arquivos extras ou integridade do dump. O manifesto precisa ser derivado do snapshot confiável.
- Não liberar a cópia como recuperável sem ensaio de restauração.

## Ensaio de recuperação (somente sintético)
Restaurar esquema, roles e dados em instância isolada autorizada; restaurar Auth conforme instruções oficiais e confirmar compatibilidade de IDs e sessões (revogar sessões antigas); recriar Storage privado e restaurar bytes via API sem sobrescrever produção. Restabelecer chaves corretas com versões. Comparar contagens, constraints, hashes e auditoria; executar scripts/security-audit.sql e scripts/report-reconciliation.sql; testar CPF existente/novo, MFA, tutor autorizado e negado, publicação/substituição/retirada/download, fila offline e sincronização. Registrar RPO/RTO medidos, erros e responsável. Manter serviço antigo fechado até aprovação. Não restaurar dados eliminados legitimamente sem aplicar regras de retenção.

Referências: https://supabase.com/docs/guides/platform/backups ; https://supabase.com/docs/guides/self-hosting/restore-from-platform ; https://supabase.com/docs/guides/storage/security/access-control .
