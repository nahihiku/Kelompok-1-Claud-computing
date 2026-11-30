pipeline {
    agent any

    environment {
        // Docker Hub repository untuk Kelompok 1 (K10 — RuangKita)
        IMAGE        = 'allfridhosaragi/ruangkita'
        TAG          = "${env.BUILD_NUMBER}"
        APP_NAME     = 'ruangkita-app'
        HEALTH_URL   = 'http://localhost:8000/health'
        // Variabel internal untuk mekanisme auto-rollback K10
        PREVIOUS_TAG = ''
        DEPLOY_DONE  = 'false'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                script {
                    if (isUnix()) {
                        sh 'git log -1 --oneline'
                    } else {
                        bat 'git log -1 --oneline'
                    }
                }
            }
        }

        stage('Test') {
            steps {
                script {
                    if (isUnix()) {
                        sh "docker build --target test -t ${IMAGE}:test ."
                    } else {
                        bat "docker build --target test -t ${IMAGE}:test ."
                    }
                }
            }
        }

        stage('Build Image') {
            steps {
                script {
                    if (isUnix()) {
                        sh """
                            docker build \
                                --target production \
                                --build-arg APP_VERSION=${TAG} \
                                -t ${IMAGE}:${TAG} \
                                -t ${IMAGE}:latest \
                                .
                        """
                    } else {
                        bat """
                            docker build ^
                                --target production ^
                                --build-arg APP_VERSION=${TAG} ^
                                -t ${IMAGE}:${TAG} ^
                                -t ${IMAGE}:latest ^
                                .
                        """
                    }
                }
            }
        }

        stage('Push Image') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-credentials',
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_PASS'
                )]) {
                    script {
                        if (isUnix()) {
                            sh '''
                                echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
                                docker push "${IMAGE}:${TAG}"
                                docker push "${IMAGE}:latest"
                            '''
                        } else {
                            powershell '''
                                $ErrorActionPreference = "Continue"
                                $configDir = Join-Path $env:WORKSPACE ".docker-auth-tmp"
                                try {
                                    New-Item -ItemType Directory -Force -Path $configDir | Out-Null
                                    $pair = "$($env:DOCKER_USER):$($env:DOCKER_PASS)"
                                    $auth = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($pair))
                                    $config = @{
                                        auths = @{
                                            "https://index.docker.io/v1/" = @{
                                                auth = $auth
                                            }
                                        }
                                    } | ConvertTo-Json -Depth 5
                                    $configPath = Join-Path $configDir "config.json"
                                    [System.IO.File]::WriteAllText($configPath, $config, (New-Object System.Text.UTF8Encoding($false)))
                                    $env:DOCKER_CONFIG = $configDir

                                    docker push "$($env:IMAGE):$($env:TAG)"
                                    if ($LASTEXITCODE -ne 0) { throw "Docker push tag $($env:TAG) gagal." }

                                    docker push "$($env:IMAGE):latest"
                                    if ($LASTEXITCODE -ne 0) { throw "Docker push tag latest gagal." }
                                } finally {
                                    $env:DOCKER_CONFIG = $null
                                    if (Test-Path $configDir) {
                                        Remove-Item -Recurse -Force $configDir -ErrorAction SilentlyContinue
                                    }
                                }
                            '''
                        }
                    }
                }
            }
        }

        stage('Deploy') {
            steps {
                withCredentials([file(credentialsId: 'ruangkita-env', variable: 'ENV_FILE')]) {
                    script {
                        def currentImage = ''
                        if (isUnix()) {
                            currentImage = sh(
                                script: "docker inspect --format='{{.Config.Image}}' ${APP_NAME} 2>/dev/null || true",
                                returnStdout: true
                            ).trim()
                        } else {
                            currentImage = powershell(
                                script: "\$out = docker inspect --format='{{.Config.Image}}' ${APP_NAME} 2>\$null; if (\$LASTEXITCODE -eq 0) { \$out }; exit 0",
                                returnStdout: true
                            ).trim()
                        }

                        if (currentImage && currentImage.contains(':')) {
                            env.PREVIOUS_TAG = currentImage.tokenize(':').last()
                        } else {
                            env.PREVIOUS_TAG = ''
                        }

                        echo "Current running image before deploy: ${currentImage ?: 'none'}"
                        echo "Recorded PREVIOUS_TAG for rollback: ${env.PREVIOUS_TAG ?: 'none'}"

                        env.DEPLOY_DONE = 'true'

                        if (isUnix()) {
                            sh '''
                                cp "$ENV_FILE" .env
                                DOCKER_IMAGE="${IMAGE}" IMAGE_TAG="${TAG}" APP_VERSION="${TAG}" docker compose -p ruangkita pull app
                                DOCKER_IMAGE="${IMAGE}" IMAGE_TAG="${TAG}" APP_VERSION="${TAG}" docker compose -p ruangkita up -d
                            '''
                        } else {
                            powershell '''
                                $ErrorActionPreference = "Continue"
                                Copy-Item -Force $env:ENV_FILE .env
                                $env:DOCKER_IMAGE = $env:IMAGE
                                $env:IMAGE_TAG = $env:TAG
                                $env:APP_VERSION = $env:TAG
                                docker compose -p ruangkita pull app
                                if ($LASTEXITCODE -ne 0) { throw "docker compose pull app gagal." }
                                docker compose -p ruangkita up -d
                                if ($LASTEXITCODE -ne 0) { throw "docker compose up -d gagal." }
                            '''
                        }
                    }
                }
            }
        }

        stage('Smoke Test') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            echo "Running smoke test against ${HEALTH_URL}..."
                            attempt=1
                            max_attempts=10
                            while [ "$attempt" -le "$max_attempts" ]; do
                                if curl -fsS "${HEALTH_URL}"; then
                                    echo ""
                                    echo "Smoke test PASSED on attempt ${attempt}."
                                    exit 0
                                fi
                                echo "Attempt ${attempt}/${max_attempts} failed. Waiting 3s..."
                                attempt=$((attempt + 1))
                                sleep 3
                            done
                            echo "Smoke test FAILED: ${HEALTH_URL} did not return HTTP 200."
                            exit 1
                        '''
                    } else {
                        powershell '''
                            Write-Host "Running smoke test against $($env:HEALTH_URL)..."
                            $maxAttempts = 10
                            for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
                                try {
                                    $res = Invoke-RestMethod -Uri $env:HEALTH_URL -TimeoutSec 5 -ErrorAction Stop
                                    $json = $res | ConvertTo-Json -Compress
                                    Write-Host ""
                                    Write-Host "Smoke test PASSED on attempt ${attempt}: ${json}"
                                    exit 0
                                } catch {
                                    Write-Host "Attempt ${attempt}/${maxAttempts} failed. Waiting 3s..."
                                    Start-Sleep -Seconds 3
                                }
                            }
                            Write-Error "Smoke test FAILED: $($env:HEALTH_URL) did not return HTTP 200."
                            exit 1
                        '''
                    }
                }
            }
        }
    }

    post {
        success {
            echo "Pipeline SUKSES: ${IMAGE}:${TAG} ter-deploy dan /health merespons 200 OK."
        }
        failure {
            script {
                echo "Pipeline GAGAL: periksa stage yang merah di Stage View."

                // Auto-rollback K10: hanya berjalan jika kegagalan terjadi setelah tahap Deploy dimulai
                if (env.DEPLOY_DONE == 'true' && env.PREVIOUS_TAG?.trim() && env.PREVIOUS_TAG != env.TAG) {
                    echo "AUTO-ROLLBACK K10: Mengembalikan container ke image tag sebelumnya (${IMAGE}:${env.PREVIOUS_TAG})..."
                    withCredentials([file(credentialsId: 'ruangkita-env', variable: 'ENV_FILE')]) {
                        if (isUnix()) {
                            sh '''
                                cp "$ENV_FILE" .env
                                DOCKER_IMAGE="${IMAGE}" IMAGE_TAG="${PREVIOUS_TAG}" APP_VERSION="${PREVIOUS_TAG}" docker compose -p ruangkita pull app
                                DOCKER_IMAGE="${IMAGE}" IMAGE_TAG="${PREVIOUS_TAG}" APP_VERSION="${PREVIOUS_TAG}" docker compose -p ruangkita up -d
                                sleep 10
                                echo "Verifying /health after rollback:"
                                curl -fsS "${HEALTH_URL}"
                                echo ""
                                echo "AUTO-ROLLBACK SUKSES: Aplikasi kembali ke tag ${PREVIOUS_TAG}."
                            '''
                        } else {
                            powershell '''
                                $ErrorActionPreference = "Continue"
                                Copy-Item -Force $env:ENV_FILE .env
                                $env:DOCKER_IMAGE = $env:IMAGE
                                $env:IMAGE_TAG = $env:PREVIOUS_TAG
                                $env:APP_VERSION = $env:PREVIOUS_TAG
                                docker compose -p ruangkita pull app
                                if ($LASTEXITCODE -ne 0) { throw "Rollback pull gagal." }
                                docker compose -p ruangkita up -d
                                if ($LASTEXITCODE -ne 0) { throw "Rollback up -d gagal." }
                                Start-Sleep -Seconds 10
                                Write-Host "Verifying /health after rollback:"
                                $res = Invoke-RestMethod -Uri $env:HEALTH_URL -TimeoutSec 5 -ErrorAction Stop
                                Write-Host ($res | ConvertTo-Json -Compress)
                                Write-Host "AUTO-ROLLBACK SUKSES: Aplikasi kembali ke tag $($env:PREVIOUS_TAG)."
                            '''
                        }
                    }
                } else if (env.DEPLOY_DONE == 'true') {
                    echo "AUTO-ROLLBACK dilewati: tidak ada PREVIOUS_TAG valid sebelum deploy ini."
                } else {
                    echo "Deploy belum dijalankan (gagal sebelum stage Deploy). Container lama tetap berjalan."
                }
            }
        }
        always {
            script {
                if (isUnix()) {
                    sh 'rm -f .env && docker logout || true'
                } else {
                    powershell 'Remove-Item -Force -ErrorAction SilentlyContinue .env; docker logout 2>$null; exit 0'
                }
            }
        }
    }
}
