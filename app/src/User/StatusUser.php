<?php

namespace App\src\User;

// Códigos gravados em users.status (ver User::isBlocked/getStatusNomeAttribute). Antes as
// constantes valiam 'ativo'/'bloqueado', que nada no sistema reconhecia.
class StatusUser
{
    public static string $ATIVO = '1';

    public static string $BLOQUEADO = '0';
}
