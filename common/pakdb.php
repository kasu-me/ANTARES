<?php
//pak追加申請をSQLiteで管理するための共通処理

//ステータス(コード => 表示名)。表示順もこの順序に従う
const PAK_REQUEST_STATUSES = [
	"pending" => "申請中",
	"reviewing" => "審査中",
	"rejected" => "却下",
	"approved" => "承認(反映待ち)",
	"applied" => "反映済み",
];
const PAK_REQUEST_DEFAULT_STATUS = "pending";

//申請DBのファイルパスを取得
function getPakRequestDBPath(){
	global $TEMPORARY_PAK_FILE_LIST_DB_FILE_PATH, $TEMPORARY_PAK_FILE_LIST_CSV_FILE_PATH;
	if(isset($TEMPORARY_PAK_FILE_LIST_DB_FILE_PATH) && $TEMPORARY_PAK_FILE_LIST_DB_FILE_PATH!=""){
		return $TEMPORARY_PAK_FILE_LIST_DB_FILE_PATH;
	}
	//未設定の場合は従来のCSVと同じディレクトリに作成する
	return dirname($TEMPORARY_PAK_FILE_LIST_CSV_FILE_PATH)."/pak-list.sqlite3";
}

//申請DBに接続(テーブルが存在しない場合は作成し、従来のCSVからデータを移行する)
function getPakRequestDB(){
	static $pdo = null;
	if($pdo !== null){
		return $pdo;
	}
	try{
		$pdo = new PDO("sqlite:".getPakRequestDBPath());
		$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
		$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
		$pdo->exec("PRAGMA busy_timeout = 5000");

		if(!pakRequestTableExists($pdo)){
			//同時アクセスで二重に作成しないよう、書き込みロックを取ってから再確認する
			$pdo->exec("BEGIN IMMEDIATE");
			if(!pakRequestTableExists($pdo)){
				$statusList = implode(",", array_map(fn($s) => "'".$s."'", array_keys(PAK_REQUEST_STATUSES)));
				$pdo->exec("CREATE TABLE pak_requests (
					id INTEGER PRIMARY KEY AUTOINCREMENT,
					author TEXT NOT NULL,
					file_name TEXT NOT NULL UNIQUE,
					description TEXT NOT NULL,
					status TEXT NOT NULL DEFAULT '".PAK_REQUEST_DEFAULT_STATUS."' CHECK(status IN (".$statusList.")),
					requested_at TEXT
				)");
				migratePakRequestsFromCSV($pdo);
			}
			$pdo->exec("COMMIT");
		}
	}catch(Exception $e){
		if($pdo !== null){
			try{ $pdo->exec("ROLLBACK"); }catch(Exception $ignored){}
		}
		$pdo = null;
		header('HTTP/1.0 500');
		echo '{"message":"申請データベースに接続できません。","type":"error"}';
		exit();
	}
	return $pdo;
}

function pakRequestTableExists($pdo){
	return $pdo->query("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='pak_requests'")->fetchColumn() > 0;
}

//従来のCSV(申請者名,ファイル名,説明)から申請データを取り込む
function migratePakRequestsFromCSV($pdo){
	global $TEMPORARY_PAK_FILE_LIST_CSV_FILE_PATH, $TEMPORARY_PAK_FILE_DIRECTORY_PATH;
	if(!isset($TEMPORARY_PAK_FILE_LIST_CSV_FILE_PATH) || !is_file($TEMPORARY_PAK_FILE_LIST_CSV_FILE_PATH)){
		return;
	}
	$statement = $pdo->prepare("INSERT OR REPLACE INTO pak_requests (author, file_name, description, status, requested_at) VALUES (?, ?, ?, ?, ?)");
	foreach (explode("\n", file_get_contents($TEMPORARY_PAK_FILE_LIST_CSV_FILE_PATH)) as $line) {
		$addedPakInfo = explode(",", trim($line));
		if(count($addedPakInfo)!=3){
			continue;
		}
		//申請日時はCSVに記録されていないため、アップロードされたファイルの更新日時で代用する
		$filePath = $TEMPORARY_PAK_FILE_DIRECTORY_PATH."/".$addedPakInfo[1];
		$requestedAt = is_file($filePath) ? date("Y-m-d H:i:s", filemtime($filePath)) : null;
		$statement->execute([$addedPakInfo[0], $addedPakInfo[1], $addedPakInfo[2], PAK_REQUEST_DEFAULT_STATUS, $requestedAt]);
	}
}
?>
